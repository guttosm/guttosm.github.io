import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nProvider';
import { DeliveryShowcase } from './DeliveryShowcase';

const show = () =>
  render(
    <I18nProvider initialLocale="en">
      <DeliveryShowcase />
    </I18nProvider>,
  );
const currentStep = () => screen.getAllByRole('button').find((button) => button.getAttribute('aria-current') === 'step');
const play = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('DeliveryShowcase', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs every step in order, then starts again', async () => {
    show();
    const seen = [currentStep()?.textContent];
    for (let i = 0; i < 300 && seen.length < 7; i++) {
      await play(100);
      const now = currentStep()?.textContent;
      if (now !== seen[seen.length - 1]) seen.push(now);
    }
    expect(seen.map((text) => text?.match(/^(git push|Terraform|GitHub Actions|Docker image|Canary|Live on EKS)/)?.[0])).toEqual([
      'git push', 'Terraform', 'GitHub Actions', 'Docker image', 'Canary', 'Live on EKS', 'git push',
    ]);
  });

  it('turns the file of a chosen step into its result', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^Canary/ }));

    expect(container.querySelector('.delivery-file')).toHaveTextContent('rollout.yaml');
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(0);
    await play(5400);
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(4);
    expect(container.querySelectorAll('.delivery-pods [data-new]')).toHaveLength(10);
  });

  it('builds the picture of the architecture from the Terraform file', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^Terraform/ }));

    expect(container.querySelector('.delivery-file')).toHaveTextContent('main.tf');
    expect(container.querySelectorAll('.iso-piece[data-shown]')).toHaveLength(0);
    await play(7500);
    expect(container.querySelectorAll('.iso-piece[data-shown]')).toHaveLength(4);
    expect(container.querySelector('.architecture')).toHaveAttribute('data-complete');
    const names = Array.from(container.querySelectorAll('.architecture-scene text'), (text) => text.textContent);
    expect(names).toEqual(expect.arrayContaining(['VPC', 'Route 53', 'ALB', 'ECR', 'RDS', 'Kafka brokers', 'Kafka topics']));
    expect(names).toEqual(expect.arrayContaining(['EKS cluster', 'Control plane', 'Ingress', 'Service', 'HPA', 'Pods', 'Nodes']));
  });

  it('fills the flask as the test suites pass', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^GitHub Actions/ }));
    const level = () => Number(container.querySelector<SVGGElement>('.flask-level')!.style.transform.match(/[\d.]+/)![0]);
    const empty = level();

    await play(3500);
    const partly = level();
    expect(partly).toBeLessThan(empty);
    expect(container.querySelector('.flask')).not.toHaveAttribute('data-full');

    await play(2200);
    expect(level()).toBeLessThan(partly);
    expect(container.querySelector('.flask')).toHaveAttribute('data-full');
    expect(container.querySelector('.delivery-result-title')).toHaveTextContent('4/4');
  });

  it('stays on its step while paused', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await play(5000);
    expect(within(currentStep()!).getByText('git push')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await play(1500);
    expect(within(currentStep()!).getByText('Terraform')).toBeInTheDocument();
  });

  it('shows the finished release without moving for reduced motion', async () => {
    const original = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ ...original(query), matches: true }));
    const { container } = show();
    await play(5000);

    expect(within(currentStep()!).getByText('Live on EKS')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
  });
});
