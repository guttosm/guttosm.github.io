// The delivery showcase on the About page: the steps of the pipeline graph and the file each one works on.
// Titles and results are translated in src/i18n/messages, keyed by the ids below.

/** Steps that turn a file into something running, in the order the showcase plays them. */
export const TRANSFORM_IDS = ['terraform', 'test', 'image', 'canary'] as const;
export type TransformId = (typeof TRANSFORM_IDS)[number];

export const STEP_IDS = ['push', ...TRANSFORM_IDS, 'live'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Terraform and the tests both start from the push; the canary needs the cluster and the image. */
export const EDGES: readonly (readonly [StepId, StepId])[] = [
  ['push', 'terraform'],
  ['push', 'test'],
  ['test', 'image'],
  ['terraform', 'canary'],
  ['image', 'canary'],
  ['canary', 'live'],
];

/** The logo of each step, from public/technology-icons. */
export const STEP_LOGOS: Record<StepId, string | null> = {
  push: null,
  terraform: 'terraform',
  test: 'github-actions',
  image: 'docker',
  canary: 'kubernetes',
  live: 'eks',
};

export const SOURCES: Record<TransformId, { file: string; code: readonly string[] }> = {
  terraform: {
    file: 'main.tf',
    code: [
      'module "network" { ... }',
      'module "dns" { ... }',
      'module "alb" { ... }',
      'module "eks" { ... }',
      'module "ecr" { ... }',
      'module "rds" { ... }',
      'module "kafka" { ... }',
      'module "iam" { ... }',
    ],
  },
  test: {
    file: '.github/workflows/ci.yml',
    code: [
      'on:',
      '  push:',
      '    branches: [main]',
      'jobs:',
      '  lint:        make lint',
      '  unit:        make test-unit',
      '  integration: make test-int',
      '  e2e:         make test-e2e',
    ],
  },
  image: {
    file: 'Dockerfile',
    code: [
      'FROM golang AS build',
      'COPY . .',
      'RUN go build -o /app ./cmd/api',
      '',
      'FROM distroless/static',
      'COPY --from=build /app /app',
      'USER 65532',
      'ENTRYPOINT ["/app"]',
    ],
  },
  canary: {
    file: 'rollout.yaml',
    code: [
      'kind: Rollout',
      'strategy:',
      '  canary:',
      '    steps:',
      '      - setWeight: 20',
      '      - analysis: datadog',
      '      - setWeight: 60',
      '      - analysis: datadog',
    ],
  },
};

/** Share of the pods on the new version after each result row of the canary. */
export const CANARY_WEIGHTS = [0, 20, 20, 60, 100] as const;
