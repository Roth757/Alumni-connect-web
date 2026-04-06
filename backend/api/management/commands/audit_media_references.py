import csv
import json
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote, urlparse

from django.apps import apps
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import models
from django.utils import timezone


class Command(BaseCommand):
    help = (
        "Scan DB media references (FileField/ImageField and media-backed URLField values) "
        "and report missing files in MEDIA_ROOT."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--app",
            action="append",
            dest="apps",
            default=[],
            help="Limit scan to one or more app labels (repeatable). Example: --app posts --app users",
        )
        parser.add_argument(
            "--path-prefix",
            default="",
            help="Only include references whose media-relative path starts with this value (e.g. uploads/).",
        )
        parser.add_argument(
            "--include-existing",
            action="store_true",
            help="Include existing references in stdout output (stdout defaults to missing only).",
        )
        parser.add_argument(
            "--include-non-media-urls",
            action="store_true",
            help="Include URLField values that are not under MEDIA_URL (for auditing only).",
        )
        parser.add_argument(
            "--output-json",
            default="",
            help="Optional path to write full JSON report.",
        )
        parser.add_argument(
            "--output-csv",
            default="",
            help="Optional path to write missing-reference CSV report.",
        )
        parser.add_argument(
            "--limit",
            type=int,
            default=200,
            help="Max rows to print to stdout (default: 200).",
        )

    def handle(self, *args, **options):
        media_root = Path(settings.MEDIA_ROOT)
        media_url = settings.MEDIA_URL or "/media/"
        media_prefix = self._normalize_media_prefix(media_url)
        app_filter = set(options["apps"] or [])
        path_prefix = (options["path_prefix"] or "").lstrip("/")

        references = []
        scan_counts = defaultdict(int)

        for model in apps.get_models():
            if app_filter and model._meta.app_label not in app_filter:
                continue

            for field in model._meta.fields:
                if not isinstance(field, (models.FileField, models.ImageField, models.URLField)):
                    continue

                queryset = (
                    model._default_manager.exclude(**{field.name: ""})
                    .exclude(**{f"{field.name}__isnull": True})
                    .values_list("pk", field.name)
                )

                for record_id, raw_value in queryset.iterator():
                    reference = self._build_reference(
                        model=model,
                        field=field,
                        record_id=record_id,
                        raw_value=raw_value,
                        media_root=media_root,
                        media_prefix=media_prefix,
                        include_non_media_urls=options["include_non_media_urls"],
                    )
                    if not reference:
                        continue
                    if path_prefix and not reference["relative_path"].startswith(path_prefix):
                        continue
                    references.append(reference)
                    key = f"{reference['model']}.{reference['field_name']}"
                    scan_counts[key] += 1

        missing = [ref for ref in references if ref["exists"] is False]
        existing = [ref for ref in references if ref["exists"] is True]
        external = [ref for ref in references if ref["exists"] is None]

        summary = {
            "scanned_references": len(references),
            "missing_files": len(missing),
            "existing_files": len(existing),
            "non_media_urls": len(external),
            "scanned_fields": dict(sorted(scan_counts.items())),
        }

        self.stdout.write(self.style.SUCCESS("Media reference audit complete."))
        self.stdout.write(f"MEDIA_ROOT: {media_root}")
        self.stdout.write(f"MEDIA_URL: {media_url}")
        self.stdout.write(f"Scanned references: {summary['scanned_references']}")
        self.stdout.write(f"Missing files: {summary['missing_files']}")
        self.stdout.write(f"Existing files: {summary['existing_files']}")
        self.stdout.write(f"Non-media URL values: {summary['non_media_urls']}")

        printable = references if options["include_existing"] else missing
        if printable:
            limit = max(options["limit"], 0)
            shown = printable[:limit] if limit else printable
            for row in shown:
                if row["exists"] is False:
                    status_label = "MISSING"
                elif row["exists"] is True:
                    status_label = "OK"
                else:
                    status_label = "EXTERNAL"
                self.stdout.write(
                    f"[{status_label}] {row['model']} id={row['record_id']} "
                    f"field={row['field_name']} value={row['stored_value']} "
                    f"path={row['expected_disk_path'] or '-'} "
                    f"action={row['recommended_action']}"
                )
            if limit and len(printable) > limit:
                self.stdout.write(
                    f"... truncated {len(printable) - limit} row(s). "
                    "Increase --limit to print more."
                )
        else:
            self.stdout.write("No matching references found.")

        if options["output_json"]:
            output_path = Path(options["output_json"])
            output_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "generated_at": timezone.now().isoformat(),
                "media_root": str(media_root),
                "media_url": media_url,
                "path_prefix_filter": path_prefix or None,
                "app_filter": sorted(app_filter) if app_filter else None,
                "summary": summary,
                "references": references,
                "missing": missing,
            }
            output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
            self.stdout.write(self.style.SUCCESS(f"Wrote JSON report: {output_path}"))

        if options["output_csv"]:
            output_path = Path(options["output_csv"])
            output_path.parent.mkdir(parents=True, exist_ok=True)
            with output_path.open("w", newline="", encoding="utf-8") as handle:
                writer = csv.DictWriter(
                    handle,
                    fieldnames=[
                        "model",
                        "record_id",
                        "field_name",
                        "field_type",
                        "stored_value",
                        "relative_path",
                        "expected_disk_path",
                        "exists",
                        "recommended_action",
                    ],
                )
                writer.writeheader()
                for row in missing:
                    writer.writerow(
                        {
                            "model": row["model"],
                            "record_id": row["record_id"],
                            "field_name": row["field_name"],
                            "field_type": row["field_type"],
                            "stored_value": row["stored_value"],
                            "relative_path": row["relative_path"],
                            "expected_disk_path": row["expected_disk_path"],
                            "exists": row["exists"],
                            "recommended_action": row["recommended_action"],
                        }
                    )
            self.stdout.write(self.style.SUCCESS(f"Wrote CSV report: {output_path}"))

    def _build_reference(
        self,
        *,
        model,
        field,
        record_id,
        raw_value,
        media_root,
        media_prefix,
        include_non_media_urls,
    ):
        stored_value = str(raw_value or "").strip()
        if not stored_value:
            return None

        relative_path = ""
        expected_disk_path = ""
        exists = None

        if isinstance(field, (models.FileField, models.ImageField)):
            relative_path = stored_value.lstrip("/")
            expected_disk_path = str((media_root / relative_path).resolve())
            exists = (media_root / relative_path).exists()
        elif isinstance(field, models.URLField):
            relative_path = self._relative_media_path_from_url(
                stored_value, media_prefix
            )
            if not relative_path:
                if not include_non_media_urls:
                    return None
            else:
                expected_disk_path = str((media_root / relative_path).resolve())
                exists = (media_root / relative_path).exists()
        else:
            return None

        return {
            "model": f"{model._meta.app_label}.{model.__name__}",
            "record_id": record_id,
            "field_name": field.name,
            "field_type": field.__class__.__name__,
            "stored_value": stored_value,
            "relative_path": relative_path,
            "expected_disk_path": expected_disk_path,
            "exists": exists,
            "recommended_action": self._recommended_action(field, exists),
        }

    @staticmethod
    def _normalize_media_prefix(media_url):
        trimmed = (media_url or "/media/").strip()
        if not trimmed:
            return "/"
        return f"/{trimmed.strip('/')}/"

    @staticmethod
    def _relative_media_path_from_url(value, media_prefix):
        if not value:
            return ""

        parsed = urlparse(value)
        if value.startswith(media_prefix):
            media_path = value
        elif parsed.path.startswith(media_prefix):
            media_path = parsed.path
        else:
            return ""

        relative = unquote(media_path[len(media_prefix) :]).lstrip("/")
        return relative

    @staticmethod
    def _recommended_action(field, exists):
        if exists is True:
            return "none"
        if exists is None:
            return "external_url"
        if field.null:
            return "set_null_or_reupload"
        if getattr(field, "blank", False):
            return "set_blank_or_reupload"
        return "reupload_or_delete_record"
