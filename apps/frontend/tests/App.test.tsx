import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../src/App';

describe('App (Multi-screen UX, accessibility, and privacy boundary)', () => {
  it('renders Checker home with accessible password input and show/hide toggle', () => {
    render(<App />);
    const input = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(input.type).toBe('password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleBtn);
    expect(input.type).toBe('text');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('analyzes password locally without network requests and opens Analysis Details', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<App />);

    const input = screen.getByLabelText(/^password$/i);
    fireEvent.change(input, { target: { value: 'Summer2026!' } });
    expect(fetchSpy).not.toHaveBeenCalled();

    // Detected patterns and recommendations appear immediately without clicking Analyze
    expect(screen.getByRole('heading', { name: /detected patterns/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /recommendations/i })).toBeInTheDocument();
    expect(screen.getByText(/Date or year suffix/i)).toBeInTheDocument();

    const analyzeBtn = screen.getByRole('button', { name: /analyze password/i });
    fireEvent.click(analyzeBtn);

    expect(screen.getByRole('heading', { name: /analysis details/i })).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('clears transient password state when Clear button is clicked', () => {
    render(<App />);
    const input = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Summer2026!' } });

    const clearBtn = screen.getByRole('button', { name: /clear password/i });
    fireEvent.click(clearBtn);

    expect(input.value).toBe('');
    expect(screen.getByRole('button', { name: /analyze password/i })).toBeDisabled();
  });

  it('navigates to Generator and More tabs and opens Password Copied modal', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /^generator$/i }));
    expect(screen.getByRole('heading', { name: /password generator/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /passphrase/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /copy to clipboard/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/password copied!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^more$/i }));
    expect(screen.getByRole('heading', { name: /^more$/i })).toBeInTheDocument();
    expect(screen.getByText(/privacy audit/i)).toBeInTheDocument();
  });
});
