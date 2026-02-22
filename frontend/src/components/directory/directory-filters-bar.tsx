'use client';

import type { FormEvent } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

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
  return (
    <div className="space-y-3">
      <form
        className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,170px)_minmax(0,1fr)_auto_auto]"
        onSubmit={onSubmit}
      >
        <div className="relative">
          <label htmlFor="directory-filter-name" className="sr-only">
            Name
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="directory-filter-name"
            aria-label="Name"
            value={filters.name}
            onChange={(event) => onFilterChange('name', event.target.value)}
            placeholder="Name"
            className="h-10 rounded-full border-[#E5E7EB] bg-white pl-9"
          />
        </div>

        <div>
          <label htmlFor="directory-filter-program" className="sr-only">
            Program
          </label>
          <Input
            id="directory-filter-program"
            aria-label="Program"
            value={filters.program}
            onChange={(event) => onFilterChange('program', event.target.value)}
            placeholder="Program"
            className="h-10 rounded-full border-[#E5E7EB] bg-white"
          />
        </div>

        <div>
          <label htmlFor="directory-filter-graduation-year" className="sr-only">
            Graduation year
          </label>
          <Input
            id="directory-filter-graduation-year"
            type="number"
            min={1950}
            max={2100}
            aria-label="Graduation year"
            value={filters.graduation_year}
            onChange={(event) => onFilterChange('graduation_year', event.target.value)}
            placeholder="Year"
            className="h-10 rounded-full border-[#E5E7EB] bg-white"
          />
        </div>

        <div>
          <label htmlFor="directory-filter-occupation" className="sr-only">
            Occupation
          </label>
          <Input
            id="directory-filter-occupation"
            aria-label="Occupation"
            value={filters.occupation}
            onChange={(event) => onFilterChange('occupation', event.target.value)}
            placeholder="Occupation"
            className="h-10 rounded-full border-[#E5E7EB] bg-white"
          />
        </div>

        <Button
          type="submit"
          className="h-10 rounded-full bg-primary-800 px-6 text-white hover:bg-primary-900"
        >
          Search
        </Button>

        <Button
          type="button"
          variant="ghost"
          className="h-10 rounded-full px-4 text-slate-600 hover:bg-slate-100 hover:text-slate-800"
          onClick={onClear}
        >
          Clear
        </Button>
      </form>

      {activeFilters.length ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Active filters:</span>
          {activeFilters.map((filter) => (
            <span
              key={`${filter.key}-${filter.value}`}
              className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 font-medium text-primary-800"
            >
              {filter.label}: {filter.value}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
