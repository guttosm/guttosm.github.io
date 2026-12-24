// The delivery showcase on the About page: the steps of the pipeline graph and the file each one works on.
// Titles and results are translated in src/i18n/messages, keyed by the ids below.

/** Steps that turn a file into something running, in the order the showcase plays them. */
export const TRANSFORM_IDS = ['terraform', 'test', 'image', 'canary', 'datadog'] as const;
export type TransformId = (typeof TRANSFORM_IDS)[number];

export const STEP_IDS = ['push', 'actions', 'terraform', 'test', 'image', 'canary', 'live', 'datadog'] as const;
export type StepId = (typeof STEP_IDS)[number];

/** GitHub Actions starts Terraform and the shared Go workflow; the canary needs the cluster and the image. */
export const EDGES: readonly (readonly [StepId, StepId])[] = [
  ['push', 'actions'],
  ['actions', 'terraform'],
  ['actions', 'test'],
  ['test', 'image'],
  ['terraform', 'canary'],
  ['image', 'canary'],
  ['canary', 'live'],
];

/** Datadog gets its monitors from Terraform, judges the canary and watches what is live. */
export const WATCHED: readonly StepId[] = ['terraform', 'canary', 'live'];

/** The logo of each step, from public/technology-icons. Datadog has its own mark. */
export const STEP_LOGOS: Record<Exclude<StepId, 'datadog'>, string | null> = {
  push: null,
  actions: 'github-actions',
  terraform: 'terraform',
  test: 'go',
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
      '  pipeline:',
      '    uses: guttosm/go-workflows/',
      '      .github/workflows/',
      '      go-app.yml@v2',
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
  datadog: {
    file: 'datadog.tf',
    code: [
      '# datadog_*',
      'dashboard       "service" { ... }',
      'monitor         "service" { ... }',
      'slo             "availability" { ... }',
      'synthetics_test "login" { ... }',
      'logs_pipeline   "service" { ... }',
      'aws_integration "account" { ... }',
    ],
  },
};

/** Share of the pods on the new version after each result row of the canary. */
export const CANARY_WEIGHTS = [0, 20, 20, 60, 100] as const;
