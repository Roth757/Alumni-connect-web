'use client';

import React, { type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PROGRAMS } from '@/constants/programs';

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
    'h-11 w-full min-w-0 overflow-hidden text-ellipsis whitespace-nowrap rounded-full border-[#D1D5DB] bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 focus-visible:ring-primary-600 focus-visible:ring-offset-1';
  const selectBaseClass =
    'h-11 w-full min-w-0 rounded-full border border-[#D1D5DB] bg-white px-4 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-1';

  return (
    <div className="space-y-3">
      <form className="flex flex-col gap-3 lg:flex-row lg:items-start" onSubmit={onSubmit}>
        <div className="flex min-w-0 flex-1 flex-wrap gap-3">
          <div className="relative min-w-0 basis-full md:flex-[1_1_320px]">
            <label htmlFor="directory-filter-name" className="sr-only">
              Name
            </label>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              id="directory-filter-name"
              aria-label="Name"
              value={filters.name}
              onChange={(event) => onFilterChange('name', event.target.value)}
              placeholder="Name"
              className={`${inputBaseClass} pl-11`}
            />
          </div>

          <div className="min-w-0 flex-[1_1_160px] md:flex-[0_1_160px]">
            <label htmlFor="directory-filter-program" className="sr-only">
              Program
            </label>
            <select
              id="directory-filter-program"
              aria-label="Program"
              value={filters.program}
              onChange={(event) => onFilterChange('program', event.target.value)}
              className={selectBaseClass}
            >
              <option value="">All programs</option>
              {PROGRAMS.map((program) => (
                <option key={program} value={program}>
                  {program}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 flex-[1_1_160px] md:flex-[0_1_160px]">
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
              className={`no-spinner ${inputBaseClass}`}
            />
          </div>

          <div className="min-w-0 flex-[1_1_160px] md:flex-[0_1_160px]">
            <label htmlFor="directory-filter-occupation" className="sr-only">
              Occupation
            </label>
            <Input
              id="directory-filter-occupation"
              aria-label="Occupation"
              value={filters.occupation}
              onChange={(event) => onFilterChange('occupation', event.target.value)}
              placeholder="Occupation"
              className={inputBaseClass}
            />
          </div>
        </div>

        <div className="flex w-full flex-wrap gap-3 sm:flex-nowrap lg:w-auto lg:shrink-0">
          <Button
            type="submit"
            className="h-11 flex-1 rounded-full bg-primary-800 px-6 text-base text-white hover:bg-primary-900 sm:flex-none"
          >
            Search
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="h-11 flex-1 rounded-full px-4 text-base text-slate-700 hover:bg-slate-100 hover:text-slate-900 sm:flex-none"
            onClick={onClear}
          >
            Clear
          </Button>
        </div>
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
