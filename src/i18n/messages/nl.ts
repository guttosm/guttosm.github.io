import type { Messages } from '../types';

export const nl: Messages = {
  meta: {
    title: 'Gustavo Moraes · Software Engineer',
    description:
      'Software engineer gespecialiseerd in event-driven backends, cloud en identity: Java, Go, Kafka, Okta, AWS en GCP.',
  },
  a11y: {
    skipToContent: 'Naar de inhoud',
    mainNav: 'Hoofdmenu',
    openMenu: 'Menu openen',
    closeMenu: 'Menu sluiten',
    switchToLight: 'Lichte modus inschakelen',
    switchToDark: 'Donkere modus inschakelen',
    language: 'Taal',
  },
  nav: {
    about: 'Over mij',
    experience: 'Ervaring',
    skills: "Vaardigheden",
    contact: 'Contact',
  },
  intro: { skip: 'Intro overslaan' },
  hero: {
    eyebrow: 'Software Engineer · Backend, Cloud en Identity',
    intro: "Ik bouw event-driven backends in Java en Go en werk aan clouddelivery en identity.",
    viewExperience: 'Bekijk ervaring',
    downloadCv: 'Download cv',
    location: 'Eindhoven, Nederland · Portugees en Engels (C1)',
  },
  dashboard: {
    architecture: "Event-driven architectuur",
    delivery: {
      telemetry: "Observability",
      signals: ["API-traces","Consumerlag","Databaselatentie"],
    },
    identity: {
      lead: "Aanmeldingen vanaf veel plekken komen uit bij één identity-platform. Bij PicPay werkte ik aan die laag: Okta-integraties voor single sign-on, multifactorauthenticatie en het beheer van de gebruikerslevenscyclus. De kaart is een illustratie met gesimuleerd verkeer.",
      mapLabel: 'Wereldkaart. Aanmeldverzoeken reizen van zes steden naar één identity-platform.',
      rejected: 'Geweigerde aanmelding',
      cities: { sf: 'San Francisco', sp: 'São Paulo', am: 'Amsterdam', mb: 'Mumbai', tk: 'Tokio', sy: 'Sydney' },
    },
  },
  about: {
    title: 'Ik bouw het, zet het live en houd het draaiend',
    lead: [
      'Ik werk sinds 2015 in de ',
      { mark: 'backend' },
      ', nu met Java en Go, en hield in elke baan producten in productie draaiend. Ik integreer ',
      { mark: 'identity' },
      ' met Okta en ken uit mijn ',
      { mark: 'DevOps' },
      '-jaren de pipelines en Kubernetes-clusters van binnenuit.',
    ],
    body: [
      'Buiten het werk: gedragseconomie, hondentraining, sporten en anime.',
    ],
    delivery: {
      title: 'Zo breng ik software live',
      lead: 'Een merge naar main start GitHub Actions, en die voert alles uit: gedeelde Go-workflows testen en bouwen de service, Terraform richt AWS in en een canary brengt de release naar EKS. Datadog bewaakt alles.',
      steps: {
        push: { title: 'git push', text: 'Merge naar main' },
        actions: { title: 'GitHub Actions', text: 'Voert alles uit' },
        terraform: { title: 'Terraform', text: 'AWS inrichten' },
        test: { title: 'go-workflows', text: 'Lint, tests, e2e' },
        image: { title: 'Docker-image', text: 'Bouwen en pushen' },
        canary: { title: 'Helm canary', text: '20% → 60% → 100%' },
        live: { title: 'Live op EKS', text: 'Al het verkeer' },
        datadog: { title: 'Datadog', text: 'Bewaakt elke release en alles wat draait' },
      },
      architecture: {
        observability: 'Observability',
        cluster: 'EKS-cluster',
        controlPlane: 'Control plane',
        nodes: 'Nodes',
        brokers: 'Kafka-brokers',
        topics: 'Kafka-topics',
      },
      results: {
        test: {
          title: 'Controles',
          rows: [
            { title: 'Lint en build', text: 'Ook opmaak en mocks' },
            { title: 'Unittests', text: 'Geslaagd' },
            { title: 'Integratietests', text: 'Geslaagd' },
            { title: 'End-to-endtests', text: 'Geslaagd' },
          ],
        },
        image: {
          title: 'Containerimage',
          rows: [
            { title: 'Go-binary', text: 'Statisch gelinkt' },
            { title: 'Minimale image', text: 'Geen shell, geen root' },
            { title: 'Getagd met de commit', text: 'sha-3f9c2ab' },
            { title: 'Naar de registry gepusht', text: 'Vastgezet op digest, met SBOM' },
          ],
        },
        canary: {
          title: 'Nieuwe versie',
          rows: [
            { title: '20% canary', text: 'Eerste pods op de nieuwe versie' },
            { title: 'Datadog-analyse', text: 'Foutpercentage en latency zijn gezond' },
            { title: '60% canary', text: 'Opnieuw geanalyseerd' },
            { title: '100% uitgerold', text: 'Een mislukte controle draait terug' },
          ],
        },
        datadog: {
          title: 'Bewaakt door Datadog',
          rows: [
            { title: 'Elke deploy', text: 'Gemeld met versie en commit' },
            { title: 'Traces, logs en metrics', text: 'Van de API tot de database' },
            { title: "SLO's en monitors", text: 'Waarschuwen als het error budget opraakt' },
            { title: 'Synthetische login', text: 'Een testgebruiker controleert de service' },
          ],
        },
      },
    },
    focus: {
      backends: {
        title: 'Event-driven backends',
        text: "Als eerste backend-engineer van Clara bouwde ik de architectuur vanaf nul opnieuw op voor de lancering in Brazilië en hielp ik de eerste 10.000 klanten binnen te halen. Bij Ambush leidde ik een Binance Wallet-service van Java-monoliet naar event-driven Go met Kafka, goed voor 200.000 requests per minuut.",
      },
      identity: {
        title: 'Identity en toegang',
        text: "Bij Grupo Casas Bahia verving ik verouderde logins door identity in de cloud: 40% minder authenticatieproblemen en 30% sneller inloggen. Bij PicPay integreerde ik Okta voor single sign-on, multifactorauthenticatie en gebruikersbeheer, met SAML, JWT en SCIM.",
      },
      cloud: {
        title: 'DevOps en cloud',
        text: "Als DevOps-engineer bij Grupo Casas Bahia en PicPay bouwde ik pipelines met Jenkins en GitHub Actions, beheerde ik Kubernetes op OpenShift en EKS en richtte ik AWS in met Terraform. Bij Jumbo leid ik het team en breng ik releases uit met Helm-canaries, inclusief on-calldiensten.",
      },
    },
  },
  experience: {
    companies: 'Bedrijven',
    title: 'Ervaring',
    present: 'heden',
    via: 'via',
    showMore: 'Meer tonen',
    showLess: 'Minder tonen',
    jobs: {
      jumbo: {
        role: 'Senior Software Engineer',
        place: "Veghel, Nederland · Hybride",
        summary: "Ik leid het technische werk van het productteam bij Jumbo en bouw services die producten beschikbaar helpen houden voor online aankopen.",
        text: [
          "Ik coördineer het technische werk van het team en ontwikkel nieuwe microservices in Java 23 en Spring Boot voor de productbeschikbaarheid in de webshop. Ik documenteer oplossingen en teken architectuurdiagrammen, zodat het team kan beoordelen hoe de services samenwerken. Ik schrijf unit- en integratietests voor het gedrag van de services en hun integraties.",
          "Ik gebruik Terraform om AWS-resources in te richten en Datadog-dashboards als code te beheren. Ik zet pipelines op met GitHub Actions, beheer Kubernetes-releases met Helm-charts en voer wijzigingen geleidelijk door met canary-uitrol.",
          "Ik draai mee in de bereikbaarheidsdienst, onderzoek productie-incidenten en los problemen in draaiende services op. Mijn werk beslaat de hele levenscyclus van een service, van ontwerp en implementatie tot deployment en productieondersteuning.",
        ],
      },
      ambush: {
        role: 'Back End Developer Specialist · Binance Wallet',
        place: 'São Paulo, Brazilië · Op afstand',
        summary: "Ik leidde de migratie van een interne Binance Wallet-service van een Java-monoliet naar event-driven Go-microservices, met Kafka voor asynchrone transactieverwerking.",
        text: [
          'Ontwikkeling en modernisering van de interne walletservice, een kernonderdeel van de financiële infrastructuur van het platform. Ik leidde de migratie van een monolithische, op Java gebaseerde architectuur naar moderne, event-driven microservices in Go (Golang), wat de schaalbaarheid, fouttolerantie en isolatie van services aanzienlijk verbeterde. Ik ontwierp en bouwde nieuwe RESTful API’s en eventworkflows, met technologieën zoals Kafka voor betrouwbare, asynchrone verwerking van grote aantallen transacties. Mijn focus op clean architecture, testen (unit-, integratie- en regressietests) en samenwerking tussen teams zorgde voor hoge codekwaliteit en een consistente oplevering van bedrijfskritische functionaliteit.',
        ],
      },
      clara: {
        role: 'Software Development Specialist',
        place: 'São Paulo, Brazilië · Op afstand',
        summary: "Als eerste backend-engineer van Clara bouwde ik de architectuur vanaf nul opnieuw op voor de lancering in Brazilië en hielp ik de eerste 10.000 klanten binnen te halen. Ik bouwde services met Go en Kafka en automatiseerde de inrichting van AWS en releases met Terraform, Jenkins en GitHub Actions.",
        text: [
          'Ik ontwikkelde microservices in Go (Golang) volgens een event-driven architectuur, met Kafka als message broker voor de communicatie en datastromen tussen gedistribueerde services. Naast de backendservices gebruikte ik Go voor automatiseringstools en scripts die het inrichten van infrastructuur, het configureren van omgevingen en deployments versnelden. Ik ontwierp en onderhield CI/CD-pipelines met Git voor versiebeheer, gekoppeld aan Jenkins en GitHub Actions voor geautomatiseerde builds en deployments, en bewaakte de codekwaliteit en testdekking met SonarCloud. Daarnaast paste ik Infrastructure as Code (IaC) toe met Terraform om AWS-resources in te richten en te configureren, voor schaalbare en reproduceerbare cloudomgevingen. Ook hielp ik productieproblemen te analyseren en op te lossen, wat mijn praktijkervaring in zowel development als infrastructuurbeheer versterkte.',
        ],
      },
      picpay: {
        role: 'Platform Specialist',
        place: 'São Paulo, Brazilië · Op afstand',
        summary: "Bij PicPay bouwde ik services met Java en Spring en werkte ik aan CI/CD, AWS-infrastructuur en identity-integraties.",
        text: [
          'Ontwikkeling van applicaties in een microservicesarchitectuur volgens de SOLID-principes en DDD, met Java 11 en Spring Framework-modules zoals Spring Batch, Spring Boot, Spring Data en Spring Security. We werkten met pub/sub op Kafka-topics, beheerden projectdependencies centraal in GitHub Packages en maten codekwaliteit en testdekking met SonarCloud. We gebruikten het Atlassian-ecosysteem, met Confluence voor procesdocumentatie en Jira voor de taken van het squad, en GitHub als remote repository. We werkten agile met Scrum, aangevuld met onder meer Kanban en XP.',
          'Ontwerp van het CI/CD-proces met verschillende technologieën: Git voor versiebeheer, met de repository beschikbaar voor Jenkins, GitHub Actions of Drone (afhankelijk van het type project) om te builden, controle door SonarCloud op de integriteit van de unittests en de kwaliteit van de code, en Harness om de applicatie te deployen. Docker voor images en containerbeheer, en Terraform om AWS-resources zoals EC2, EKS, MSK, ElastiCache, ECR, RDS, S3, Route 53, VPC, SNS, IAM en SQS automatisch aan te maken en te configureren. Troubleshooting met monitoringtools zoals New Relic, Grafana en Prometheus. Tot slot gebruik en beheer van Kafka-brokers.',
        ],
      },
      'casas-bahia-ewave': {
        role: 'Senior Software Engineer · SRE/DevOps',
        place: 'São Caetano do Sul · Op locatie',
        text: [
          'Ik ontwierp en bouwde robuuste microservices in Go (Golang), met een event-driven architectuur op basis van Kafka voor betrouwbare en schaalbare communicatie tussen services. Mijn werk ging verder dan applicatieontwikkeling: ik bouwde ook automatiseringstools in Go om infrastructuurtaken te beheren, omgevingen consistent te houden en deployments te stroomlijnen. Ik bouwde CI/CD-pipelines met Git voor versiebeheer, gekoppeld aan Jenkins en GitHub Actions om builds en deployments te stroomlijnen, en hield de codekwaliteit en testdekking hoog met analyses in SonarCloud. Met Terraform en AWS paste ik Infrastructure as Code (IaC) toe om cloudinfrastructuur in te richten, serviceconfiguraties te beheren en schaalbare productieomgevingen te onderhouden. Mijn betrokkenheid van begin tot eind, van de kernlogica tot het automatiseren en troubleshooten van gedistribueerde systemen, laat brede ervaring zien met het bouwen van snelle backendsystemen in Go.',
          'We monitorden de productieomgeving en losten problemen op met monitoringtools zoals Dynatrace, Grafana en Prometheus. Ontwikkeling van pipelines met Jenkins, en beheer en orkestratie van containers met Kubernetes via OpenShift.',
        ],
      },
      'spc-brasil-taking': {
        role: 'Java Software Engineer',
        place: 'Regio São Paulo · Op locatie',
        text: [
          'Analyse, documentatie en ontwikkeling van POC’s om aan de eisen van klanten te voldoen. Meestal gebruikten we design sprints om ons te sturen en het verwachte resultaat te bereiken. Ontwikkeling van back-endfunctionaliteit met Spring Framework-modules (Boot, Cloud, Data, JDBC en Security) en front-endfunctionaliteit met JavaScript-frameworks zoals React en Angular. Aan beide kanten lag de nadruk op een microservicesarchitectuur, met goede implementatiepraktijken en schaalbaarheid.',
        ],
      },
      'casas-bahia-people-pro': {
        role: 'Analist en systeemontwikkelaar',
        place: 'Regio São Paulo · Op locatie',
        text: [
          'We gebruiken Spring Framework-modules zoals Spring Boot, Spring Data, Spring Security en Spring Cloud (Netflix OSS) om microservices te ontwikkelen in de AWS-omgeving. We ontwerpen de architectuur van de gekozen oplossing en documenteren die in Confluence. Versiebeheer gebeurt met Git en deployments met Jenkins, met projectdependencies centraal in Nexus en codekwaliteit en testdekking gemeten met SonarQube. We werken volgens TDD om bugs te beperken en de applicaties consistent te houden zonder bestaande code te breken. Voor het beheer van de applicatielevenscyclus kozen we voor Scrum.',
        ],
      },
      'engineering-do-brasil': {
        role: 'Analist en systeemontwikkelaar',
        place: 'Regio São Paulo · Op locatie',
        text: [
          'Analyse van eisen, het opstellen van stroomdiagrammen en documentatie volgens de wensen van de klant. Ontwikkeling van applicaties op het J2EE-platform met de nadruk op SOA, en van webapplicaties met JPA 2, JSF 2.2 en PrimeFaces 5.0. XML-transformaties met XSL, validatie met XSD, en het opzetten en configureren van BPM-processen.',
          'We ondersteunen legacysystemen: we lossen kritieke meldingen met grote impact op, debuggen de gegevensverwerking en corrigeren queries en stored procedures. We gebruiken Git met GitLab-repositories en geautomatiseerde tests met JUnit 4 om de werking van elke functionaliteit te waarborgen.',
        ],
      },
      'smart-staff': {
        role: 'Java-ontwikkelaar',
        place: 'São Caetano do Sul, Brazilië · Op locatie',
        text: [
          'Analyse van eisen, het opstellen van stroomdiagrammen en documentatie volgens de wensen van de klant. Ontwikkeling van nieuwe applicaties en ondersteuning van bestaande legacyapplicaties op het Java EE-platform met JPA 2, JSF 2 en PrimeFaces, volgens de agile methodieken Scrum en XP. Broncodebeheer met Git in GitHub-repositories, en unittests met JUnit 4 om de werking van de functionaliteit van elk project te waarborgen.',
        ],
      },
    },
  },
  skills: {
    title: 'Stack van technologieën',
    groups: {
      languages: 'Talen en frameworks',
      identity: 'Identity en beveiliging',
      aws: 'AWS',
      gcp: 'GCP',
      devops: 'DevOps en observability',
      data: 'Messaging, data en tools',
    },
    facts: [
      {
        label: 'Opleiding',
        title: 'FIAP University',
        text: 'Bachelor Analyse en Softwareontwikkeling · december 2014',
      },
      { label: 'Talen', title: 'Portugees, moedertaal', text: 'Engels, C1 (gevorderd)' },
      {
        label: 'Werkwijze',
        title: "Unit- en integratietests",
        text: 'Code reviews, sollicitatiegesprekken, architectuurdocumentatie',
      },
    ],
  },
  contact: {
    title: {
      before: 'Laten we iets ',
      words: ['veiligs', 'veerkrachtigs', 'schaalbaars', 'snels'],
      after: ' bouwen',
    },
    lead: 'Zoek je iemand voor backend-, cloud- of identitywerk? Stuur me een bericht, dan neem ik contact met je op.',
    emailMe: 'E-mail sturen',
    emailReady: 'Klaar',
    emailOpening: 'Je e-mailapp wordt geopend',
    linkedIn: 'LinkedIn',
    fields: { email: 'E-mail', phone: 'Telefoon', linkedin: 'LinkedIn', github: 'GitHub', location: 'Woonplaats' },
    location: 'Eindhoven, Nederland',
    copyField: (field) => `${field} kopiëren`,
    copied: 'Gekopieerd naar het klembord',
    craft: {
      title: 'Drie lagen, één antwoord',
      lead: 'De regels waarmee ik bouw, in de woorden van Robert C. Martin, Uncle Bob.',
      layers: {
        tests: {
          label: 'Tests',
          quote: '“Code zonder tests is geen clean code.”',
          text: 'Ik dek elke service af met unit- en integratietests, zodat een foute wijziging stopt voordat iemand er last van heeft.',
        },
        code: {
          label: 'Clean code',
          quote: '“Het is niet genoeg dat code werkt.”',
          text: 'Iemand moet die code later lezen en aanpassen. Duidelijke namen en kleine functies maken dat veilig.',
        },
        delivery: {
          label: 'Oplevering',
          quote: '“De enige manier om snel te gaan, is om het goed te doen.”',
          text: 'Als de twee lagen eronder kloppen, is een release niets bijzonders: klein, regelmatig en makkelijk terug te draaien.',
        },
      },
    },
  },
  notFound: {
    title: 'Pagina niet gevonden',
    text: 'De pagina die je zoekt bestaat niet of is verplaatst.',
    home: 'Terug naar home',
    pages: "Pagina's op deze site",
  },
};
