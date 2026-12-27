import { fireEvent, screen, within } from '@testing-library/react';

export async function toggleCourse(name: string, container: HTMLElement = document.body): Promise<void> {
  const input = await within(container).findByRole('combobox', { name: 'Lehrveranstaltungen' });
  fireEvent.click(input);
  fireEvent.click(screen.getByRole('option', { name }));
  fireEvent.keyDown(input, { key: 'Escape' });
}
