import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROGRAMS } from '@/constants/programs';
import {
  DirectoryFiltersBar,
  type DirectoryFilterValues,
} from '@/components/directory/directory-filters-bar';

const EMPTY_FILTERS: DirectoryFilterValues = {
  name: '',
  program: '',
  graduation_year: '',
  occupation: '',
};

afterEach(() => {
  cleanup();
});

describe('DirectoryFiltersBar', () => {
  it('renders Program dropdown options from the shared PROGRAMS list', () => {
    render(
      <DirectoryFiltersBar
        filters={EMPTY_FILTERS}
        activeFilters={[]}
        onFilterChange={() => undefined}
        onSubmit={(event) => event.preventDefault()}
        onClear={() => undefined}
      />
    );

    const programSelect = screen.getByLabelText('Program') as HTMLSelectElement;
    const optionValues = Array.from(programSelect.options).map((option) => option.value);

    expect(optionValues[0]).toBe('');
    expect(programSelect.options[0]?.textContent).toBe('All programs');
    expect(optionValues.slice(1)).toEqual(PROGRAMS);
  });

  it('sends an empty value when All programs is selected', () => {
    const onFilterChange = vi.fn();

    render(
      <DirectoryFiltersBar
        filters={EMPTY_FILTERS}
        activeFilters={[]}
        onFilterChange={onFilterChange}
        onSubmit={(event) => event.preventDefault()}
        onClear={() => undefined}
      />
    );

    const programSelect = screen.getByLabelText('Program');
    fireEvent.change(programSelect, { target: { value: 'Computer Science' } });
    fireEvent.change(programSelect, { target: { value: '' } });

    expect(onFilterChange).toHaveBeenNthCalledWith(1, 'program', 'Computer Science');
    expect(onFilterChange).toHaveBeenNthCalledWith(2, 'program', '');
  });
});
