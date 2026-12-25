import type { Messages } from '../types';

export const pt: Messages = {
  meta: {
    title: 'Gustavo Moraes · Engenheiro de Software',
    description:
      'Engenheiro de software especializado em backends orientados a eventos, nuvem e identidade: Java, Go, Kafka, Okta, AWS e GCP.',
  },
  a11y: {
    skipToContent: 'Pular para o conteúdo',
    mainNav: 'Principal',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    switchToLight: 'Mudar para o modo claro',
    switchToDark: 'Mudar para o modo escuro',
    language: 'Idioma',
  },
  nav: {
    about: 'Sobre',
    experience: 'Experiência',
    skills: "Tecnologias",
    contact: 'Contato',
  },
  intro: { skip: 'Pular intro' },
  hero: {
    eyebrow: 'Engenheiro de Software · Backend, Cloud e Identidade',
    intro: "Construo backends orientados a eventos em Java e Go e trabalho com entrega em nuvem e identidade.",
    viewExperience: 'Ver experiência',
    downloadCv: 'Baixar CV',
    location: 'Eindhoven, Países Baixos · Português e inglês (C1)',
  },
  dashboard: {
    architecture: "Arquitetura orientada a eventos",
    delivery: {
      telemetry: "Observabilidade",
      signals: ["Traces da API","Atraso do consumidor","Latência do banco"],
    },
    identity: {
      lead: "Logins de muitos lugares chegam a uma única plataforma de identidade. No PicPay, trabalhei nessa camada: integrações do Okta para autenticação única, autenticação multifator e gestão do ciclo de vida dos usuários. O mapa é uma ilustração com tráfego simulado.",
      mapLabel: 'Mapa-múndi. Pedidos de login viajam de seis cidades até uma plataforma de identidade.',
      rejected: 'Login recusado',
      cities: { sf: 'São Francisco', sp: 'São Paulo', am: 'Amsterdã', mb: 'Mumbai', tk: 'Tóquio', sy: 'Sydney' },
    },
  },
  about: {
    title: 'Construo, coloco no ar e cuido em produção',
    lead: [
      'Trabalho com ',
      { mark: 'backend' },
      ' desde 2015, hoje em Java e Go, e sustentei produtos em produção em todos os empregos. Integro ',
      { mark: 'identidade' },
      ' com Okta e, dos anos como ',
      { mark: 'DevOps' },
      ', conheço por dentro os pipelines e os clusters Kubernetes.',
    ],
    body: [
      'Longe do teclado: economia comportamental, adestramento de cães, academia e anime.',
    ],
    delivery: {
      title: 'Como eu entrego',
      lead: 'Um merge na main inicia o GitHub Actions, que executa tudo: workflows Go compartilhados testam e constroem o serviço, o Terraform provisiona a AWS e um canary leva a versão ao EKS. O Datadog observa tudo.',
      steps: {
        push: { title: 'git push', text: 'Merge na main' },
        actions: { title: 'GitHub Actions', text: 'Executa tudo' },
        terraform: { title: 'Terraform', text: 'Provisiona a AWS' },
        test: { title: 'go-workflows', text: 'Lint, testes, e2e' },
        image: { title: 'Imagem Docker', text: 'Build e push' },
        canary: { title: 'Helm canary', text: '20% → 60% → 100%' },
        live: { title: 'No ar no EKS', text: 'Todo o tráfego' },
        datadog: { title: 'Datadog', text: 'Observa cada versão e tudo o que está rodando' },
      },
      architecture: {
        observability: 'Observabilidade',
        cluster: 'Cluster EKS',
        controlPlane: 'Control plane',
        nodes: 'Nós',
        brokers: 'Brokers Kafka',
        topics: 'Tópicos Kafka',
      },
      results: {
        test: {
          title: 'Verificações',
          rows: [
            { title: 'Lint e build', text: 'Formatação e mocks também' },
            { title: 'Testes unitários', text: 'Aprovados' },
            { title: 'Testes de integração', text: 'Aprovados' },
            { title: 'Testes end-to-end', text: 'Aprovados' },
          ],
        },
        image: {
          title: 'Imagem do contêiner',
          rows: [
            { title: 'Binário Go', text: 'Linkado estaticamente' },
            { title: 'Imagem mínima', text: 'Sem shell e sem root' },
            { title: 'Tag com o commit', text: 'sha-3f9c2ab' },
            { title: 'Enviada ao registry', text: 'Fixada por digest, com SBOM' },
          ],
        },
        canary: {
          title: 'Nova versão',
          rows: [
            { title: 'Canary em 20%', text: 'Primeiros pods na nova versão' },
            { title: 'Análise no Datadog', text: 'Taxa de erros e latência saudáveis' },
            { title: 'Canary em 60%', text: 'Analisado novamente' },
            { title: '100% promovido', text: 'Uma falha reverteria a versão' },
          ],
        },
        datadog: {
          title: 'Observado pelo Datadog',
          rows: [
            { title: 'Cada deploy', text: 'Registrado com versão e commit' },
            { title: 'Traces, logs e métricas', text: 'Da API ao banco de dados' },
            { title: 'SLOs e monitores', text: 'Alertam quando o error budget é consumido' },
            { title: 'Login sintético', text: 'Um usuário de teste verifica o serviço' },
          ],
        },
      },
    },
    focus: {
      backends: {
        title: 'Backends orientados a eventos',
        text: "Primeira contratação de backend da Clara, recriei a arquitetura do zero para o lançamento no Brasil e ajudei a trazer os primeiros 10.000 clientes. Na Ambush, liderei a migração de um serviço da Binance Wallet, de monólito Java para Go orientado a eventos com Kafka, atendendo 200 mil requisições por minuto.",
      },
      identity: {
        title: 'Identidade e acesso',
        text: "No Grupo Casas Bahia, troquei logins legados por identidade na nuvem: 40% menos problemas de autenticação e login 30% mais rápido. No PicPay, integrei o Okta para login único, autenticação multifator e ciclo de vida dos usuários, com SAML, JWT e SCIM.",
      },
      cloud: {
        title: 'DevOps e cloud',
        text: "Como DevOps no Grupo Casas Bahia e no PicPay, criei pipelines com Jenkins e GitHub Actions, cuidei de clusters Kubernetes em OpenShift e EKS e provisionei a AWS com Terraform. Na Jumbo, lidero o time e publico com rollouts canário do Helm, com plantão em produção.",
      },
    },
  },
  experience: {
    companies: 'Empresas',
    title: 'Experiência',
    present: 'atual',
    via: 'via',
    showMore: 'Mostrar mais',
    showLess: 'Mostrar menos',
    jobs: {
      jumbo: {
        role: 'Engenheiro de Software Sênior',
        place: "Veghel, Países Baixos · Híbrido",
        summary: "Lidero o trabalho técnico do time de Produtos da Jumbo e desenvolvo serviços que ajudam a manter produtos disponíveis para compras online.",
        text: [
          "Coordeno o trabalho técnico do time e desenvolvo microsserviços em Java 23 e Spring Boot voltados à disponibilidade de produtos na loja online. Documento as soluções e desenho diagramas de arquitetura para que o time possa revisar como os serviços se conectam. Escrevo testes unitários e de integração para cobrir o comportamento dos serviços e de suas integrações.",
          "Uso Terraform para provisionar e configurar recursos da AWS e gerenciar dashboards do Datadog como código. Implemento pipelines com GitHub Actions, gerencio releases no Kubernetes com charts Helm e uso rollouts canário para introduzir mudanças de forma gradual.",
          "Participo da escala de plantão, investigo incidentes de produção e atuo na resolução de problemas nos serviços em operação. Minha atuação cobre o ciclo completo dos serviços, do desenho e da implementação ao deploy e ao suporte em produção.",
        ],
      },
      ambush: {
        role: 'Especialista em Desenvolvimento Back-end · Binance Wallet',
        place: 'São Paulo, Brasil · Remoto',
        summary: "Liderei a migração de um serviço interno da Binance Wallet de um monólito Java para microsserviços Go orientados a eventos, com Kafka para processar transações de forma assíncrona.",
        text: [
          'Desenvolvimento e modernização do serviço interno de carteira, um componente central da infraestrutura financeira da plataforma. Liderei a migração de uma arquitetura monolítica em Java para microsserviços orientados a eventos em Go (Golang), melhorando significativamente a escalabilidade, a tolerância a falhas e o isolamento dos serviços. Projetei e implementei novas APIs RESTful e fluxos de eventos, integrando tecnologias como o Kafka para permitir o processamento confiável e assíncrono de transações em alto volume. Meu foco em arquitetura limpa, testes (unitários, de integração e de regressão) e colaboração entre times garantiu alta qualidade de código e entrega consistente de funcionalidades críticas para o negócio.',
        ],
      },
      clara: {
        role: 'Especialista em Desenvolvimento de Software',
        place: 'São Paulo, Brasil · Remoto',
        summary: "Primeira contratação de backend da Clara, recriei a arquitetura do zero para o lançamento no Brasil e ajudei a trazer os primeiros 10.000 clientes para a plataforma. Desenvolvi serviços em Go e Kafka e automatizei o provisionamento da AWS e as entregas com Terraform, Jenkins e GitHub Actions.",
        text: [
          'Desenvolvi microsserviços em Go (Golang) seguindo uma arquitetura orientada a eventos, usando o Kafka como message broker para orquestrar a comunicação e o fluxo de dados entre serviços distribuídos. Além da implementação de serviços backend, usei Go para criar ferramentas de automação e scripts que agilizaram o provisionamento de infraestrutura, a configuração de ambientes e as tarefas de deploy. Projetei e mantive pipelines de CI/CD com Git para versionamento, integrados ao Jenkins e ao GitHub Actions para automação de build e deploy, garantindo a qualidade do código e a cobertura de testes com o SonarCloud. Também apliquei práticas de Infraestrutura como Código (IaC) com Terraform para provisionar e configurar recursos na AWS, criando ambientes em nuvem escaláveis e reproduzíveis. Além disso, contribuí para diagnosticar e resolver problemas em produção, reforçando minha experiência prática tanto em desenvolvimento quanto em operações de infraestrutura.',
        ],
      },
      picpay: {
        role: 'Especialista de Plataforma',
        place: 'São Paulo, Brasil · Remoto',
        summary: "Desenvolvi serviços Java e Spring no PicPay e trabalhei com CI/CD, infraestrutura na AWS e integrações de identidade.",
        text: [
          'Desenvolvimento de aplicações em uma arquitetura de microsserviços seguindo os princípios SOLID e o DDD, com Java 11 e módulos do Spring Framework como Spring Batch, Spring Boot, Spring Data e Spring Security, trabalhando com o conceito de pub/sub em tópicos Kafka, centralizando as dependências dos projetos no GitHub Packages e medindo a qualidade do código e a cobertura de testes com o SonarCloud. Usávamos o ecossistema Atlassian, com o Confluence para documentar processos e o Jira para as tarefas do squad, e o GitHub como repositório remoto. Trabalhávamos com metodologia ágil usando Scrum, em conjunto com outras como Kanban e XP.',
          'Desenho do processo de CI/CD com várias tecnologias: Git para o versionamento do código, com o repositório disponível para Jenkins, GitHub Actions ou Drone (dependendo do tipo de projeto) fazerem o build, a análise do SonarCloud para garantir a integridade dos testes unitários e a qualidade do código, e o Harness para o deploy da aplicação. Docker para gerar imagens e gerenciar contêineres, e Terraform para automatizar a criação e a configuração de recursos na AWS, como EC2, EKS, MSK, ElastiCache, ECR, RDS, S3, Route 53, VPC, SNS, IAM e SQS. Troubleshooting com ferramentas de monitoramento como New Relic, Grafana e Prometheus. Por fim, uso e administração de brokers Kafka.',
        ],
      },
      'casas-bahia-ewave': {
        role: 'Engenheiro de Software Sênior · SRE/DevOps',
        place: 'São Caetano do Sul · Presencial',
        text: [
          'Projetei e implementei microsserviços robustos em Go (Golang), adotando uma arquitetura orientada a eventos com Kafka para garantir uma comunicação confiável e escalável entre os serviços. Meu trabalho foi além do desenvolvimento de aplicações: também criei ferramentas de automação em Go para gerenciar tarefas de infraestrutura, garantir a consistência dos ambientes e agilizar as operações de deploy. Construí pipelines de CI/CD com Git para versionamento, integrados ao Jenkins e ao GitHub Actions para agilizar os processos de build e deploy, e mantive altos padrões de qualidade de código e cobertura de testes com a análise do SonarCloud. Com Terraform e AWS, apliquei os princípios de Infraestrutura como Código (IaC) para provisionar a infraestrutura em nuvem, gerenciar configurações de serviços e manter ambientes de produção escaláveis. Meu envolvimento de ponta a ponta, da lógica de negócio à automação e ao troubleshooting de sistemas distribuídos, reflete uma ampla experiência na construção de sistemas backend de alto desempenho com Go.',
          'Monitorávamos a operação no ambiente de produção, fazendo troubleshooting com ferramentas como Dynatrace, Grafana e Prometheus. Desenvolvimento de pipelines com Jenkins, e administração e orquestração de contêineres com Kubernetes via OpenShift.',
        ],
      },
      'spc-brasil-taking': {
        role: 'Engenheiro de Software Java',
        place: 'Grande São Paulo · Presencial',
        text: [
          'Análise, documentação e desenvolvimento de POCs para atender aos requisitos dos clientes. Usávamos design sprints na maior parte do tempo para nos guiar e chegar ao resultado esperado. Desenvolvimento de demandas de back-end com módulos do Spring Framework (Boot, Cloud, Data, JDBC e Security) e de front-end com frameworks JavaScript como React e Angular. Nas duas frentes, a arquitetura era focada em microsserviços, seguindo boas práticas de implementação e escalabilidade.',
        ],
      },
      'casas-bahia-people-pro': {
        role: 'Analista e Desenvolvedor de Sistemas',
        place: 'Grande São Paulo · Presencial',
        text: [
          'Usamos módulos do Spring Framework como Spring Boot, Spring Data, Spring Security e Spring Cloud (Netflix OSS) para desenvolver microsserviços no ambiente AWS. Desenhamos a arquitetura da solução escolhida, documentada no Confluence. O versionamento é feito com Git e o deploy das aplicações com Jenkins, com as dependências dos projetos centralizadas no Nexus e a qualidade do código e a cobertura de testes medidas com o SonarQube. Seguimos TDD para minimizar bugs e manter as aplicações consistentes sem quebrar nenhuma parte do código. Para a gestão do ciclo de vida das aplicações, escolhemos o framework Scrum.',
        ],
      },
      'engineering-do-brasil': {
        role: 'Analista e Desenvolvedor de Sistemas',
        place: 'Grande São Paulo · Presencial',
        text: [
          'Análise de requisitos, elaboração de fluxogramas e documentação de acordo com as demandas do cliente. Desenvolvimento de aplicações na plataforma J2EE com ênfase em arquitetura SOA, além de aplicações web com JPA 2, JSF 2.2 e PrimeFaces 5.0. Transformações de XML com XSL, validação com XSD e criação e configuração de processos BPM.',
          'Damos suporte a sistemas legados, resolvendo chamados críticos de alto impacto, depurando o processamento de dados e corrigindo queries e stored procedures. Usamos Git com repositórios no GitLab e testes automatizados com JUnit 4 para garantir a integridade de cada funcionalidade.',
        ],
      },
      'smart-staff': {
        role: 'Desenvolvedor Java',
        place: 'São Caetano do Sul, Brasil · Presencial',
        text: [
          'Análise de requisitos, elaboração de fluxogramas e documentação de acordo com as demandas do cliente. Desenvolvimento de novas aplicações e suporte a sistemas legados na plataforma Java EE com JPA 2, JSF 2 e PrimeFaces, seguindo as metodologias ágeis Scrum e XP. Gestão do código-fonte com Git em repositórios no GitHub e testes unitários com JUnit 4 para garantir a integridade das funcionalidades de cada projeto.',
        ],
      },
    },
  },
  skills: {
    title: 'Stack de Tecnologias',
    groups: {
      languages: 'Linguagens e frameworks',
      identity: 'Identidade e segurança',
      aws: 'AWS',
      gcp: 'GCP',
      devops: 'DevOps e observabilidade',
      data: 'Mensageria, dados e ferramentas',
    },
    facts: [
      {
        label: 'Formação',
        title: 'FIAP',
        text: 'Graduação em Análise e Desenvolvimento de Sistemas · dezembro de 2014',
      },
      { label: 'Idiomas', title: 'Português, nativo', text: 'Inglês, C1 (avançado)' },
      {
        label: 'Práticas',
        title: "Testes unitários e de integração",
        text: 'Code review, entrevistas técnicas, documentação de arquitetura',
      },
    ],
  },
  contact: {
    title: { before: 'Vamos construir algo ', words: ['seguro', 'resiliente', 'escalável', 'performático'] },
    lead: 'Contratando para backend, cloud ou identidade? Me mande uma mensagem e eu retorno.',
    emailMe: 'Enviar e-mail',
    emailReady: 'Pronto',
    emailOpening: 'Abrindo o seu aplicativo de e-mail',
    linkedIn: 'LinkedIn',
    fields: { email: 'E-mail', phone: 'Telefone', linkedin: 'LinkedIn', github: 'GitHub', location: 'Moro em' },
    location: 'Eindhoven, Países Baixos',
    copyField: (field) => `Copiar ${field.toLowerCase()}`,
    copied: 'Copiado para a área de transferência',
    craft: {
      title: 'Três camadas, uma resposta',
      lead: 'As regras que sigo no trabalho, nas palavras de Robert C. Martin, o Uncle Bob.',
      layers: {
        tests: {
          label: 'Testes',
          quote: '“Código sem testes não é código limpo.”',
          text: 'Cubro cada serviço com testes unitários e de integração, para que uma mudança com erro pare antes de chegar a alguém.',
        },
        code: {
          label: 'Código limpo',
          quote: '“Não basta que o código funcione.”',
          text: 'Alguém vai ler e mudar esse código depois. Nomes claros e funções pequenas tornam isso seguro.',
        },
        delivery: {
          label: 'Entrega',
          quote: '“A única forma de ir rápido é fazer bem feito.”',
          text: 'Com as duas camadas de baixo no lugar, publicar vira rotina: entregas pequenas, frequentes e fáceis de desfazer.',
        },
      },
    },
  },
  notFound: {
    title: 'Página não encontrada',
    text: 'A página que você procura não existe ou mudou de endereço.',
    home: 'Voltar ao início',
    pages: 'Páginas deste site',
  },
};
