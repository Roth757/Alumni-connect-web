'use client';

import React, { type FormEvent } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PROGRAMS } from '@/constants/programs';
import {
  directoryBadgeClassName,
  directorySectionEyebrowClassName,
} from '@/components/directory/directory-styles';
import { cn } from '@/lib/utils';

export type DirectoryFilterValues = {
  name: string;
  program: string;
  graduation_year: string;
  occupation: string;
};

type ActiveFilterChip = {
  key: keyof DirectoryFilterValues;
  label: string;
  value: string;
};

type DirectoryFiltersBarProps = {
  filters: DirectoryFilterValues;
  activeFilters: ActiveFilterChip[];
  onFilterChange: (_field: keyof DirectoryFilterValues, _value: string) => void;
  onSubmit: (_event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
};

export function DirectoryFiltersBar({
  filters,
  activeFilters,
  onFilterChange,
  onSubmit,
  onClear,
}: DirectoryFiltersBarProps) {
  const inputBaseClass =
    'h-11 w-full min-w-0 rounded-xl border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-primary-300 focus-visible:ring-primary-500';
  const fieldLabelClass =
    'text-xs font-semibold uppercase tracking-[0.14em] text-slate-500';
  const selectBaseClass =
    'h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 pr-11 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-0';

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <div className="space-y-3">
        <div className="space-y-1">
          <p className={directorySectionEyebrowClassName}>Search and filters</p>
          <p className="text-sm text-slate-600">
            Narrow the directory by name, program, cohort, or current role.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,0.9fr))]">
          <div className="min-w-0 space-y-2">
            <label htmlFor="directory-filter-name" className={fieldLabelClass}>
              Name
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="directory-filter-name"
                aria-label="Name"
                value={filters.name}
                onChange={(event) => onFilterChange('name', event.target.value)}
                placeholder="Search by alumni name or username"
                className={`${inputBaseClass} pl-11`}
              />
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="directory-filter-program"
              className={fieldLabelClass}
            >
              Program
            </label>
            <div className="relative">
              <select
                id="directory-filter-program"
                aria-label="Program"
                value={filters.program}
                onChange={(event) =>
                  onFilterChange('program', event.target.value)
                }
                className={selectBaseClass}
              >
                <option value="">All programs</option>
                {PROGRAMS.map((program) => (
                  <option key={program} value={program}>
                    {program}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="directory-filter-graduation-year"
              className={fieldLabelClass}
            >
              Graduation year
            </label>
            <Input
              id="directory-filter-graduation-year"
              type="number"
              min={1950}
              max={2100}
              aria-label="Graduation year"
              value={filters.graduation_year}
              onChange={(event) =>
                onFilterChange('graduation_year', event.target.value)
              }
              placeholder="Any year"
              className={`no-spinner ${inputBaseClass}`}
            />
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="directory-filter-occupation"
              className={fieldLabelClass}
            >
              Occupation
            </label>
            <Input
              id="directory-filter-occupation"
              aria-label="Occupation"
              value={filters.occupation}
              onChange={(event) =>
                onFilterChange('occupation', event.target.value)
              }
              placeholder="Current role or industry"
              className={inputBaseClass}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2">
          {activeFilters.length ? (
            <div className="flex flex-wrap gap-2">
              {activeFilters.map((filter) => (
                <span
                  key={`${filter.key}-${filter.value}`}
                  className={cn(
                    directoryBadgeClassName,
                    'border-primary-200 bg-primary-50 text-primary-800'
                  )}
                >
                  {filter.label}: {filter.value}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No filters applied. Results include all verified alumni profiles.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
          <Button
            type="submit"
            className="h-10 rounded-xl bg-primary-800 px-5 text-sm font-semibold text-white hover:bg-primary-900"
          >
            Search directory
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            onClick={onClear}
          >
            Clear filters
          </Button>
        </div>
      </div>
    </form>
  );
}
