import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Dialog } from '@/components/ui/Dialog';

describe('Shared Dialog component', () => {
  it('portals overlay and centered content to document.body outside transformed ancestors', () => {
    const onOpenChange = vi.fn();
    const { container } = render(
      <div style={{ transform: 'translateX(40px)' }} data-testid="transformed-ancestor">
        <Dialog
          open
          onOpenChange={onOpenChange}
          title="Add department"
          footer={
            <div>
              <button type="button">Cancel</button>
              <button type="submit">Save</button>
            </div>
          }
        >
          <p>Department form body</p>
        </Dialog>
      </div>
    );

    const ancestor = container.querySelector('[data-testid="transformed-ancestor"]');
    expect(ancestor?.querySelector('.civic-dialog-content')).toBeNull();

    const dialogContent = document.body.querySelector('.civic-dialog-content');
    const dialogOverlay = document.body.querySelector('.civic-dialog-overlay');
    expect(dialogContent).not.toBeNull();
    expect(dialogOverlay).not.toBeNull();

    expect(screen.getByRole('dialog')).toHaveTextContent('Add department');
    expect(document.body.querySelector('.civic-dialog-body')).toHaveTextContent(
      'Department form body'
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();

    fireEvent.keyDown(dialogContent!, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
