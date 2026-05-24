/**
 * Unit tests for Common UI components: LoadingSpinner, Alert, EmptyState
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LoadingSpinner, Alert, EmptyState } from '../../components/Common';

describe('LoadingSpinner', () => {
  it('renders without crashing', () => {
    const { container } = render(<LoadingSpinner />);
    // The spinner is a div with animate-spin class
    expect(container.querySelector('.animate-spin')).toBeTruthy();
  });
});

describe('Alert', () => {
  it('renders the error message', () => {
    render(<Alert type="error" message="Something went wrong" />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('renders the success message', () => {
    render(<Alert type="success" message="Saved successfully" />);
    expect(screen.getByText('Saved successfully')).toBeInTheDocument();
  });

  it('applies error styles for type="error"', () => {
    const { container } = render(<Alert type="error" message="Error" />);
    // bg-red-50 should be present
    expect(container.firstChild).toHaveClass('bg-red-50');
  });

  it('applies success styles for type="success"', () => {
    const { container } = render(<Alert type="success" message="OK" />);
    expect(container.firstChild).toHaveClass('bg-green-50');
  });

  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn();
    render(<Alert type="error" message="Closable error" onClose={onClose} />);
    fireEvent.click(screen.getByText('✕'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('does not render close button when onClose is not provided', () => {
    render(<Alert type="error" message="No close" />);
    expect(screen.queryByText('✕')).not.toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders the title and description', () => {
    render(<EmptyState title="No users found" description="Try a different search" />);
    expect(screen.getByText('No users found')).toBeInTheDocument();
    expect(screen.getByText('Try a different search')).toBeInTheDocument();
  });
});
