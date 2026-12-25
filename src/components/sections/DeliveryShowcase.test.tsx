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
    for (let i = 0; i < 450 && seen.length < 9; i++) {
      await play(100);
      const now = currentStep()?.textContent;
      if (now !== seen[seen.length - 1]) seen.push(now);
    }
    expect(seen.map((text) => text?.match(/^(git push|GitHub Actions|Terraform|go-workflows|Docker image|Helm canary|Live on EKS|Datadog)/)?.[0])).toEqual([
      'git push', 'GitHub Actions', 'Terraform', 'go-workflows', 'Docker image', 'Helm canary', 'Live on EKS', 'Datadog', 'git push',
    ]);
    // It plays the whole pipeline frame by frame, which is slow on a busy machine
  }, 20_000);

  it('turns the file of a chosen step into its result', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^Helm canary/ }));

    expect(container.querySelector('.delivery-file')).toHaveTextContent('rollout.yaml');
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(0);
    // Nothing of the result shows while the file is still passing through the beam
    await play(2700);
    expect(container.querySelector('.delivery-result')).not.toHaveAttribute('data-formed');
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(0);
    await play(3300);
    expect(container.querySelector('.delivery-result')).toHaveAttribute('data-formed');
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(4);
    expect(container.querySelectorAll('.delivery-pods [data-new]')).toHaveLength(10);
  });

  it('builds the picture of the architecture from the Terraform file', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^Terraform/ }));

    expect(container.querySelector('.delivery-file')).toHaveTextContent('main.tf');
    expect(container.querySelector('.delivery-result')).not.toHaveAttribute('data-formed');
    expect(container.querySelector('.architecture')).not.toHaveAttribute('data-live');
    await play(7500);
    expect(container.querySelector('.delivery-result')).toHaveAttribute('data-formed');
    expect(container.querySelector('.architecture img')).toHaveAttribute('src', expect.stringMatching(/architecture-ground-2000\.webp$/));
    expect(container.querySelector('.architecture')).toHaveAttribute('data-live');
    const names = Array.from(container.querySelectorAll('.architecture-names text'), (text) => text.textContent);
    expect(names).toEqual(expect.arrayContaining(['VPC', 'Route 53', 'ALB', 'ECR', 'RDS', 'Kafka brokers', 'Kafka topics']));
    expect(names).toEqual(expect.arrayContaining(['EKS cluster', 'Control plane', 'Ingress', 'Service', 'HPA', 'Pods', 'Nodes']));
  });

  it('fills the flask as the test suites pass', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^go-workflows/ }));
    const level = () => Number(container.querySelector<SVGGElement>('.flask-level')!.style.transform.match(/[\d.]+/)![0]);
    const empty = level();

    await play(4900);
    const partly = level();
    expect(partly).toBeLessThan(empty);
    expect(container.querySelector('.flask')).not.toHaveAttribute('data-full');

    await play(1200);
    expect(level()).toBeLessThan(partly);
    expect(container.querySelector('.flask')).toHaveAttribute('data-full');
    expect(container.querySelector('.delivery-result-title')).toHaveTextContent('4/4');
  });

  it('starts every step from GitHub Actions, and ends with what Datadog watches', async () => {
    const { container } = show();
    fireEvent.click(screen.getByRole('button', { name: /^GitHub Actions/ }));
    // The first file waits while the workflows start
    expect(container.querySelector('.delivery-file')).toHaveTextContent('main.tf');
    expect(container.querySelector('.delivery-node[data-step="terraform"]')).toHaveAttribute('data-status', 'pending');

    fireEvent.click(screen.getByRole('button', { name: /^Datadog/ }));
    expect(container.querySelector('.delivery-file')).toHaveTextContent('datadog.tf');
    await play(6600);
    expect(container.querySelector('.delivery-result-title')).toHaveTextContent('Watched by Datadog');
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(4);
  });

  it('shows the finished release without moving for reduced motion', async () => {
    const original = window.matchMedia;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ ...original(query), matches: true }));
    const { container } = show();
    await play(5000);

    expect(within(currentStep()!).getByText('Datadog')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-shown]')).toHaveLength(4);
  });
});
