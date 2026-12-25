import type { Messages } from '../types';

export const en: Messages = {
  meta: {
    title: 'Gustavo Moraes · Software Engineer',
    description:
      'Software engineer specialized in event-driven backends, cloud and identity: Java, Go, Kafka, Okta, AWS and GCP.',
  },
  a11y: {
    skipToContent: 'Skip to content',
    mainNav: 'Main',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    language: 'Language',
  },
  nav: {
    about: 'About',
    experience: 'Experience',
    skills: "Skills",
    contact: 'Contact',
  },
  intro: { skip: 'Skip intro' },
  hero: {
    eyebrow: 'Software Engineer · Backend, Cloud & Identity',
    intro: "I build event-driven backends in Java and Go and work on cloud delivery and identity.",
    viewExperience: 'View experience',
    downloadCv: 'Download CV',
    location: 'Eindhoven, Netherlands · Portuguese and English (C1)',
  },
  dashboard: {
    architecture: "Event-driven architecture",
    delivery: {
      telemetry: "Observability",
      signals: ["API traces","Consumer lag","Database latency"],
    },
    identity: {
      lead: "Sign-ins from many places reach one identity platform. At PicPay I worked on that layer: Okta integrations for single sign-on, multi-factor authentication and user lifecycle management. The map is an illustration with simulated traffic.",
      mapLabel: 'World map. Sign-in requests travel from six cities to one identity platform.',
      rejected: 'Rejected sign-in',
      cities: { sf: 'San Francisco', sp: 'São Paulo', am: 'Amsterdam', mb: 'Mumbai', tk: 'Tokyo', sy: 'Sydney' },
    },
  },
  about: {
    title: 'I build it, ship it and keep it running',
    lead: [
      "I've worked in ",
      { mark: 'backend' },
      ' since 2015, today in Java and Go, and have supported products in production in every job. I integrate ',
      { mark: 'identity' },
      ' with Okta and, from my ',
      { mark: 'DevOps' },
      ' years, know the pipelines and Kubernetes clusters under the hood.',
    ],
    body: [
      'Away from the keyboard: behavioral economics, dog training, the gym and anime.',
    ],
    delivery: {
      title: 'How I ship',
      lead: 'A merge to main starts GitHub Actions, and it runs everything: shared Go workflows test and build the service, Terraform provisions AWS, and a canary moves the release onto EKS. Datadog watches all of it.',
      steps: {
        push: { title: 'git push', text: 'Merge to main' },
        actions: { title: 'GitHub Actions', text: 'Runs every step' },
        terraform: { title: 'Terraform', text: 'Provision AWS' },
        test: { title: 'go-workflows', text: 'Lint, tests, e2e' },
        image: { title: 'Docker image', text: 'Build and push' },
        canary: { title: 'Helm canary', text: '20% → 60% → 100%' },
        live: { title: 'Live on EKS', text: 'All traffic' },
        datadog: { title: 'Datadog', text: 'Watches every release and everything that runs' },
      },
      architecture: {
        observability: 'Observability',
        cluster: 'EKS cluster',
        controlPlane: 'Control plane',
        nodes: 'Nodes',
        brokers: 'Kafka brokers',
        topics: 'Kafka topics',
      },
      results: {
        test: {
          title: 'Checks',
          rows: [
            { title: 'Lint and build', text: 'Format and mocks too' },
            { title: 'Unit tests', text: 'Passed' },
            { title: 'Integration tests', text: 'Passed' },
            { title: 'End-to-end tests', text: 'Passed' },
          ],
        },
        image: {
          title: 'Container image',
          rows: [
            { title: 'Go binary', text: 'Statically linked' },
            { title: 'Minimal image', text: 'No shell, non-root user' },
            { title: 'Tagged with the commit', text: 'sha-3f9c2ab' },
            { title: 'Pushed to the registry', text: 'Pinned by digest, with an SBOM' },
          ],
        },
        canary: {
          title: 'New version',
          rows: [
            { title: '20% canary', text: 'First pods on the new version' },
            { title: 'Datadog analysis', text: 'Error rate and latency are healthy' },
            { title: '60% canary', text: 'Analysed again' },
            { title: '100% promoted', text: 'A failed check would roll back' },
          ],
        },
        datadog: {
          title: 'Watched by Datadog',
          rows: [
            { title: 'Every deploy', text: 'Reported with its version and commit' },
            { title: 'Traces, logs and metrics', text: 'From the API to the database' },
            { title: 'SLOs and monitors', text: 'Alert when the error budget burns' },
            { title: 'Synthetic login', text: 'A test user checks the live service' },
          ],
        },
      },
    },
    focus: {
      backends: {
        title: 'Event-driven backends',
        text: "As Clara's first backend engineer, I recreated its architecture from scratch for the launch in Brazil and helped bring in the first 10,000 clients. At Ambush, I led a Binance Wallet service from a Java monolith to event-driven Go on Kafka, handling 200,000 requests per minute.",
      },
      identity: {
        title: 'Identity and access',
        text: "At Grupo Casas Bahia, I replaced legacy logins with cloud identity, which cut authentication issues by 40% and made sign-on 30% faster. At PicPay, I integrated Okta for single sign-on, multi-factor authentication and user lifecycle, using SAML, JWT and SCIM.",
      },
      cloud: {
        title: 'DevOps and cloud',
        text: "As a DevOps engineer at Grupo Casas Bahia and PicPay, I built Jenkins and GitHub Actions pipelines, ran Kubernetes on OpenShift and EKS, and provisioned AWS with Terraform. At Jumbo, I lead the team and release through Helm canary rollouts, with on-call duty for production.",
      },
    },
  },
  experience: {
    companies: 'Companies',
    title: 'Experience',
    present: 'Present',
    via: 'via',
    showMore: 'Show more',
    showLess: 'Show less',
    jobs: {
      jumbo: {
        role: 'Senior Software Engineer',
        place: "Veghel, Netherlands · Hybrid",
        summary: "I lead technical work for Jumbo’s Products team and build services that help keep products available for online purchase.",
        text: [
          "I coordinate the team’s technical work and develop new microservices in Java 23 and Spring Boot for online product availability. I document solution designs and draw architecture diagrams so the team can review how the services fit together. I write unit and integration tests to cover behavior within each service and across integrations.",
          "I write Terraform to provision and configure AWS resources and manage Datadog dashboards as code. I set up GitHub Actions pipelines, manage Kubernetes releases with Helm charts, and use canary rollouts to introduce changes gradually.",
          "I take part in the on-call rotation, investigate production incidents, and troubleshoot live services. This gives me responsibility across the full service lifecycle, from design and implementation through deployment and production support.",
        ],
      },
      ambush: {
        role: 'Back End Developer Specialist · Binance Wallet',
        place: 'São Paulo, Brazil · Remote',
        summary: "I led the migration of an internal Binance Wallet service from a Java monolith to event-driven Go microservices, using Kafka for asynchronous transaction processing.",
        text: [
          "Developing and modernizing the internal wallet service, a core component of the platform's financial infrastructure. I led the migration from a monolithic, Java-based architecture to a modern, event-driven microservices approach using Go (Golang), significantly improving scalability, fault tolerance, and service isolation. I designed and implemented new RESTful APIs and event workflows, integrating technologies such as Kafka to enable reliable and asynchronous processing of high-volume transactions. My focus on clean architecture, testing (unit, integration, regression), and cross-team collaboration ensured high code quality and consistent delivery of business-critical features.",
        ],
      },
      clara: {
        role: 'Software Development Specialist',
        place: 'São Paulo, Brazil · Remote',
        summary: "As Clara's first backend engineer, I recreated its architecture from scratch for the launch in Brazil and helped bring the first 10,000 clients onto the platform. I built services in Go and Kafka and automated AWS provisioning and releases with Terraform, Jenkins, and GitHub Actions.",
        text: [
          'I developed microservices in Go (Golang) following an event-driven architecture, leveraging Kafka as the message broker to orchestrate communication and data flow across distributed services. Beyond backend service implementation, I utilized Go to build automation tools and scripts that streamlined infrastructure provisioning, environment configuration, and deployment tasks. I designed and maintained CI/CD pipelines using Git for version control, integrated with Jenkins and GitHub Actions for build and deployment automation, while ensuring code quality and test coverage through SonarCloud. I also applied Infrastructure as Code (IaC) practices with Terraform to provision and configure AWS resources, enabling scalable, reproducible cloud environments. Additionally, I contributed to diagnosing and resolving production issues, reinforcing my hands-on expertise in both development and infrastructure operations.',
        ],
      },
      picpay: {
        role: 'Platform Specialist',
        place: 'São Paulo, Brazil · Remote',
        summary: "I built Java and Spring services at PicPay and worked on CI/CD, AWS infrastructure, and identity integrations.",
        text: [
          'Application development for a microservice architecture following the SOLID principles based on DDD using Java 11 with Spring Framework modules such as Spring Batch, Spring Boot, Spring Data, and Spring Security, working with the pub/sub concept of Kafka topics, centralizing project dependencies on GitHub Packages, and measuring code quality and test coverage with SonarCloud. Utilizing the Atlassian ecosystem, with Confluence for process documentation and Jira for squad tasks, and GitHub as a remote repository. We used Agile methodology with Scrum, alongside others such as Kanban and XP.',
          'CI/CD process design using various technologies: Git to control source versioning, making the repository available for Jenkins, GitHub Actions or Drone (depending on the kind of project) to build, inspected by SonarCloud to ensure the integrity of the unit tests and the quality of the application code, and Harness to deploy the application. Docker for image generation and container management, and Terraform to automate the creation and configuration of AWS resources such as EC2, EKS, MSK, ElastiCache, ECR, RDS, S3, Route 53, VPC, SNS, IAM, and SQS. Troubleshooting with monitoring tools such as New Relic, Grafana, and Prometheus. Finally, use and administration of Kafka brokers.',
        ],
      },
      'casas-bahia-ewave': {
        role: 'Senior Software Engineer · SRE/DevOps',
        place: 'São Caetano do Sul · On-site',
        text: [
          'I designed and implemented robust microservices in Go (Golang), adopting an event-driven architecture powered by Kafka to ensure reliable and scalable communication between services. My work extended beyond application development; I also engineered automation tools in Go to manage infrastructure tasks, ensure environment consistency, and streamline deployment operations. I built CI/CD pipelines using Git for version control, integrating them with Jenkins and GitHub Actions to streamline build and deployment processes. I also enforced high standards of code quality and test coverage through SonarCloud analysis. Leveraging Terraform and AWS, I applied Infrastructure as Code (IaC) principles to provision cloud infrastructure, manage service configurations, and maintain scalable production environments. My end-to-end involvement from coding core business logic to automating and troubleshooting distributed systems reflects deep expertise in building high-performance backend systems with Go.',
          'We monitored the operation in the production environment, troubleshooting with monitoring tools such as Dynatrace, Grafana, and Prometheus. Development of pipelines with Jenkins, and administration and orchestration of containers with Kubernetes through OpenShift.',
        ],
      },
      'spc-brasil-taking': {
        role: 'Java Software Engineer',
        place: 'Greater São Paulo Area · On-site',
        text: [
          'Analysis, documentation, and development of POCs to meet customer requirements. We used design sprints most of the time to guide us and achieve the expected result. Development of back-end demands using Spring Framework modules (Boot, Cloud, Data, JDBC, and Security) and front-end requests using JavaScript frameworks such as React and Angular. On both fronts of development, the architecture focused on microservices, following good implementation practices and scalability.',
        ],
      },
      'casas-bahia-people-pro': {
        role: 'Analyst and Systems Developer',
        place: 'Greater São Paulo Area · On-site',
        text: [
          'We use Spring Framework modules such as Spring Boot, Spring Data, Spring Security, and Spring Cloud based on Netflix OSS to develop microservices in the AWS environment. We design the architecture for the chosen solution during this process, documented in Confluence. Version control is done with Git and applications are deployed with Jenkins, with project dependencies centralized in Nexus, and code quality and test coverage measured with SonarQube. We follow TDD to minimize bugs and keep the applications consistent without breaking any part of the code. For application lifecycle management, we chose the Scrum framework.',
        ],
      },
      'engineering-do-brasil': {
        role: 'Analyst and Systems Developer',
        place: 'Greater São Paulo Area · On-site',
        text: [
          'Requirements analysis, preparation of flowcharts, and documentation following the demands sent by the client. Development of applications on the J2EE platform with an emphasis on SOA architecture, also working with web applications using the following frameworks: JPA 2, JSF 2.2, and PrimeFaces 5.0. XML transformations with XSL and validation with XSD, and creation and configuration of BPM processes.',
          'We support existing legacy systems, resolving critical calls with high impact on the application, debugging to track data processing, and correcting queries and stored procedures. We use Git to centralize code in GitLab repositories, and automated tests with JUnit 4 to ensure the integrity of each project feature.',
        ],
      },
      'smart-staff': {
        role: 'Java Developer',
        place: 'São Caetano do Sul, Brazil · On-site',
        text: [
          "Requirements analysis, flowcharts, and documentation following the demands sent by the client. Development of new applications and support of existing legacy ones on the Java EE platform with the following frameworks: JPA 2, JSF 2, and PrimeFaces, following the Agile Scrum and XP development methodologies. System source code management using Git through GitHub repositories. Unit testing with JUnit 4 to ensure the integrity of each project's functionality.",
        ],
      },
    },
  },
  skills: {
    title: 'Stack of Technologies',
    groups: {
      languages: 'Languages and frameworks',
      identity: 'Identity and security',
      aws: 'AWS',
      gcp: 'GCP',
      devops: 'DevOps and observability',
      data: 'Messaging, data and tools',
    },
    facts: [
      {
        label: 'Education',
        title: 'FIAP University',
        text: "Bachelor's in Analysis and Software Development · Dec 2014",
      },
      { label: 'Languages', title: 'Portuguese, native', text: 'English, C1 (advanced)' },
      {
        label: 'Practices',
        title: "Unit and integration testing",
        text: 'Code review, interviewing, architecture docs',
      },
    ],
  },
  contact: {
    title: { before: "Let's build something ", words: ['secure', 'resilient', 'scalable', 'performant'] },
    lead: "Hiring for backend, cloud or identity work? Send me a message and I'll get back to you.",
    emailMe: 'Send e-mail',
    emailReady: 'Ready',
    emailOpening: 'Opening your e-mail app',
    linkedIn: 'LinkedIn',
    fields: { email: 'Email', phone: 'Phone', linkedin: 'LinkedIn', github: 'GitHub', location: 'Based in' },
    location: 'Eindhoven, Netherlands',
    copyField: (field) => `Copy ${field.toLowerCase()}`,
    copied: 'Copied to clipboard',
    craft: {
      title: 'Three layers, one answer',
      lead: 'The rules I build by, in the words of Robert C. Martin, Uncle Bob.',
      layers: {
        tests: {
          label: 'Tests',
          quote: '“Code, without tests, is not clean.”',
          text: 'I cover each service with unit and integration tests, so a change that breaks something stops before anyone feels it.',
        },
        code: {
          label: 'Clean code',
          quote: '“It is not enough for code to work.”',
          text: 'Someone has to read it and change it later. Clear names and small functions make that safe.',
        },
        delivery: {
          label: 'Delivery',
          quote: '“The only way to go fast, is to go well.”',
          text: 'With the two layers below in place, a release is just another day: small, frequent and easy to undo.',
        },
      },
    },
  },
  notFound: {
    title: 'Page not found',
    text: "The page you're looking for doesn't exist or has moved.",
    home: 'Back to home',
    pages: 'Pages on this site',
  },
};
