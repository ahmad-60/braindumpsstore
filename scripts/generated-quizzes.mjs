// Deterministic fallback practice questions for catalog entries whose live
// pages do not expose a demo quiz. Questions are grouped by subject area so a
// generated demo still tests relevant fundamentals for each certification.

export function stableHash(value = '') {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const BANKS = {
  security: [
    {
      q: 'Which security principle grants users only the minimum level of access needed to perform their job duties?',
      o: ['Least privilege', 'Open access by default', 'Shared administrator accounts', 'Password-only authentication'],
      a: 0,
      e: 'Least privilege limits each account to the permissions required for its tasks. If an account is compromised, the attacker inherits only that limited access instead of broad administrative rights.',
    },
    {
      q: 'What is the primary purpose of multi-factor authentication (MFA)?',
      o: [
        'Require two or more independent forms of evidence before granting access',
        'Encrypt every file stored on a user device',
        'Replace the need for security patching',
        'Assign every user the same temporary password',
      ],
      a: 0,
      e: 'MFA combines factors from different categories, such as something you know, something you have, or something you are. A stolen password alone is then usually not enough to sign in.',
    },
    {
      q: 'A security awareness training program is best classified as which type of control?',
      o: ['Administrative control', 'Physical control', 'Technical control', 'Environmental control'],
      a: 0,
      e: 'Policies, procedures, and training shape how people behave and are therefore administrative controls. Locks and badges are physical controls, while firewalls and access lists are technical controls.',
    },
    {
      q: 'In the CIA triad, which property ensures that data has not been altered without authorization?',
      o: ['Integrity', 'Availability', 'Confidentiality', 'Anonymity'],
      a: 0,
      e: 'Integrity means data remains accurate and complete and can only be changed by authorized parties. Confidentiality protects secrecy, and availability keeps systems reachable when needed.',
    },
    {
      q: 'What does a network firewall primarily control?',
      o: [
        'Which network traffic is allowed or blocked according to defined rules',
        'The physical temperature of a data center',
        'The strength of user passwords during login',
        'How often backups are tested',
      ],
      a: 0,
      e: 'A firewall inspects traffic against rule sets and permits or denies it. Password policy and backup testing are separate controls, although some firewalls can also inspect encrypted or application-layer traffic.',
    },
    {
      q: 'Which activity best describes vulnerability management?',
      o: [
        'Continuously identify, prioritize, and remediate weaknesses in systems',
        'Wait for an attacker to exploit a weakness before taking action',
        'Delete all security logs after thirty days',
        'Approve every access request without review',
      ],
      a: 0,
      e: 'Vulnerability management is an ongoing cycle of discovery, risk-based prioritization, remediation, and verification. Reacting only after exploitation leaves known exposure unchecked.',
    },
    {
      q: 'What is the main security benefit of encrypting data at rest?',
      o: [
        'It protects confidentiality if the storage media is lost or stolen',
        'It guarantees that the data is always available',
        'It eliminates the need for access control lists',
        'It automatically removes malware from the data',
      ],
      a: 0,
      e: 'Encryption at rest converts stored data into ciphertext so it cannot be read without the proper key. Access controls and availability measures are still required.',
    },
    {
      q: 'In incident response, which phase normally follows containment and eradication of a security incident?',
      o: ['Recovery and validation', 'Threat modeling', 'Procurement', 'Asset inventory'],
      a: 0,
      e: 'After the threat is contained and eradicated, teams recover affected systems, verify normal operation, and then hold a lessons-learned review to improve future response.',
    },
    {
      q: 'What is the core idea behind a zero trust security architecture?',
      o: [
        'Never trust requests implicitly; verify identity and context continuously',
        'Trust every device once it connects to the internal network',
        'Rely on a single perimeter firewall as the only control',
        'Disable logging after users authenticate',
      ],
      a: 0,
      e: 'Zero trust treats every request as potentially risky and evaluates identity, device health, and context before granting access. Network location alone is not treated as proof of trust.',
    },
  ],

  cloud: [
    {
      q: 'Under the public cloud shared responsibility model, who is responsible for securing customer data and access configurations?',
      o: ['The customer', 'The cloud provider alone', 'The hardware vendor', 'The internet service provider'],
      a: 0,
      e: 'The provider secures the cloud infrastructure, while the customer remains responsible for data, identities, permissions, and workload configuration in the cloud.',
    },
    {
      q: 'Which cloud characteristic allows customers to provision computing resources automatically without human interaction?',
      o: ['On-demand self-service', 'Vendor lock-in', 'Manual procurement', 'Physical colocation'],
      a: 0,
      e: 'On-demand self-service lets consumers provision capacity through a portal or API when needed, without waiting for a provider representative to intervene.',
    },
    {
      q: 'What is the main purpose of an identity and access management (IAM) policy?',
      o: [
        'Define who can perform which actions on which resources',
        'Measure network latency between regions',
        'Store application log files permanently',
        'Compress backup images before upload',
      ],
      a: 0,
      e: 'IAM policies express permissions by binding identities or roles to allowed actions and resources. They are a primary control for enforcing least privilege in cloud environments.',
    },
    {
      q: 'Why would an architect deploy workloads across multiple availability zones?',
      o: [
        'To improve resilience if one data center or zone fails',
        'To reduce the number of IAM roles required',
        'To avoid using encryption keys',
        'To eliminate the need for monitoring',
      ],
      a: 0,
      e: 'Availability zones are isolated failure domains within a region. Distributing workloads across them helps keep an application available when a single zone experiences an outage.',
    },
    {
      q: 'What does container orchestration primarily manage?',
      o: [
        'Deployment, scaling, networking, and health of containers',
        'Physical cabling inside a data center',
        'Employee payroll and benefits',
        'Static marketing web pages only',
      ],
      a: 0,
      e: 'Orchestrators such as Kubernetes schedule containers across hosts, restart failed instances, scale replicas, and connect services.',
    },
    {
      q: 'What is the primary benefit of defining infrastructure as code (IaC)?',
      o: [
        'Repeatable, version-controlled, and auditable environment provisioning',
        'Eliminating the need for testing changes',
        'Guaranteeing that applications never fail',
        'Removing all cloud costs',
      ],
      a: 0,
      e: 'IaC stores environment definitions in source control so environments can be recreated consistently and changes reviewed like application code.',
    },
    {
      q: 'What does the 3-2-1 backup rule recommend?',
      o: [
        'Three copies of data, on two different media types, with one copy offsite',
        'Three data centers in one building and two offsite administrators',
        'Two copies of data and one weekly test',
        'Three encryption keys and two backup vendors',
      ],
      a: 0,
      e: 'The 3-2-1 rule reduces the chance that a single failure, media fault, or site disaster destroys every copy of important data.',
    },
    {
      q: 'What is the role of a hypervisor in virtualization?',
      o: [
        'Abstract physical hardware and run isolated virtual machines',
        'Assign IP addresses to physical printers',
        'Write business requirements for applications',
        'Replace the need for storage devices',
      ],
      a: 0,
      e: 'A hypervisor creates and manages virtual machines by sharing physical CPU, memory, storage, and network resources among isolated guests.',
    },
    {
      q: 'Which metric is most directly used to report the percentage of time a service is operational?',
      o: ['Availability', 'Throughput', 'Latency', 'Storage capacity'],
      a: 0,
      e: 'Availability measures uptime versus agreed service time, often expressed as a percentage in a service level agreement. Latency and throughput describe performance rather than uptime.',
    },
  ],

  networking: [
    {
      q: 'Which OSI layer is responsible for logical addressing and routing between networks?',
      o: ['Network layer', 'Physical layer', 'Data link layer', 'Presentation layer'],
      a: 0,
      e: 'Layer 3, the network layer, handles logical addressing and path selection. Routers use this layer to forward packets between different networks.',
    },
    {
      q: 'What is the primary function of DNS?',
      o: [
        'Resolve human-readable hostnames into IP addresses',
        'Assign IP addresses automatically to new clients',
        'Encrypt traffic between web browsers and servers',
        'Forward packets between VLANs',
      ],
      a: 0,
      e: 'DNS maps names such as example.com to IP addresses so applications can locate services. Automatic address assignment is handled by DHCP.',
    },
    {
      q: 'Which device forwards packets between different IP networks based on destination addresses?',
      o: ['Router', 'Hub', 'Repeater', 'Unmanaged switch'],
      a: 0,
      e: 'A router examines network-layer destination addresses and chooses an outgoing path. Switches primarily forward frames within a local network.',
    },
    {
      q: 'What is the purpose of a subnet mask?',
      o: [
        'Separate the network portion of an IP address from the host portion',
        'Encrypt packets before they leave the host',
        'Translate domain names into IP addresses',
        'Assign a MAC address to a network interface',
      ],
      a: 0,
      e: 'The subnet mask tells hosts and routers which bits of an IPv4 address identify the network and which identify the host, enabling local versus remote forwarding decisions.',
    },
    {
      q: 'Which transport protocol provides reliable, ordered delivery through acknowledgments and retransmission?',
      o: ['TCP', 'UDP', 'ICMP', 'ARP'],
      a: 0,
      e: 'TCP establishes a connection, acknowledges received segments, and retransmits lost data. UDP is connectionless and does not provide those reliability guarantees.',
    },
    {
      q: 'What role does DHCP perform on a network?',
      o: [
        'Automatically provides IP configuration such as address, mask, and gateway to clients',
        'Resolves fully qualified domain names to IP addresses',
        'Routes traffic between autonomous systems',
        'Filters malicious HTTP requests',
      ],
      a: 0,
      e: 'DHCP reduces manual configuration errors by leasing IP addresses and supplying options such as default gateway and DNS servers to clients.',
    },
    {
      q: 'What is the main purpose of a VLAN?',
      o: [
        'Segment a physical network into isolated logical broadcast domains',
        'Increase the physical cable length of a LAN',
        'Replace the need for IP addressing',
        'Automatically encrypt all wireless traffic',
      ],
      a: 0,
      e: 'VLANs let administrators group ports and devices logically, containing broadcast traffic and separating departments or security zones without separate physical switches.',
    },
    {
      q: 'What does BGP primarily do in an IP network?',
      o: [
        'Exchange routing reachability information between autonomous systems',
        'Assign MAC addresses to virtual machines',
        'Provide encrypted remote access for users',
        'Resolve service records for voice calls',
      ],
      a: 0,
      e: 'BGP is the path-vector protocol used to exchange routes among autonomous systems on the internet and in large enterprise networks.',
    },
    {
      q: 'In Wi-Fi, what does an SSID identify?',
      o: ['A wireless network name', 'A device MAC address', 'A DNS zone', 'A TCP port'],
      a: 0,
      e: 'The service set identifier (SSID) is the label clients use to discover and join a particular wireless network.',
    },
  ],

  data: [
    {
      q: 'What does ETL stand for in data integration?',
      o: ['Extract, Transform, Load', 'Evaluate, Test, Launch', 'Export, Transfer, Log', 'Encrypt, Tokenize, Link'],
      a: 0,
      e: 'ETL extracts data from sources, transforms it into a consistent format, and loads it into a target such as a data warehouse.',
    },
    {
      q: 'In a relational database, what does a primary key guarantee?',
      o: [
        'Each row can be uniquely identified and the key value is not null',
        'Every column contains unique values',
        'The table is automatically encrypted',
        'Queries never need an index',
      ],
      a: 0,
      e: 'A primary key uniquely identifies each row and cannot contain null values. Other columns are not necessarily unique.',
    },
    {
      q: 'Which type of machine learning trains on labeled examples?',
      o: ['Supervised learning', 'Unsupervised learning', 'Reinforcement learning', 'Rule-based scheduling'],
      a: 0,
      e: 'Supervised learning uses input-output pairs where the desired label is known, such as classifying emails as spam or not spam.',
    },
    {
      q: 'What is overfitting in a predictive model?',
      o: [
        'The model captures noise in the training data and generalizes poorly to new data',
        'The model uses too few features to make any prediction',
        'The model runs slower than the dashboard',
        'The model rejects all training records',
      ],
      a: 0,
      e: 'An overfit model performs well on training examples but fails to generalize. Validation data, regularization, and simpler models help detect or reduce overfitting.',
    },
    {
      q: 'What is the main purpose of data normalization in database design?',
      o: [
        'Reduce redundancy and prevent update anomalies',
        'Encrypt every column in a table',
        'Increase the number of duplicate rows',
        'Replace SQL queries with spreadsheets',
      ],
      a: 0,
      e: 'Normalization organizes attributes into related tables so facts are stored once, reducing redundancy and the risk of inconsistent updates.',
    },
    {
      q: 'In a dimensional data warehouse, what is a dimension table used for?',
      o: [
        'Store descriptive context such as customer, product, or time attributes',
        'Store only numeric transaction totals',
        'Replace the need for ETL jobs',
        'Hold database backup files',
      ],
      a: 0,
      e: 'Dimension tables provide the descriptive context used to filter and group facts in a star schema, such as who, what, where, and when.',
    },
    {
      q: 'A fraud-detection model is evaluated on data where fraudulent cases are very rare. Which metric is most informative?',
      o: [
        'Recall and precision for the fraud class, summarized by F1 or PR-AUC',
        'Overall accuracy alone',
        'Average row count of the training table',
        'Total number of columns in the dataset',
      ],
      a: 0,
      e: 'When classes are imbalanced, a model can score high accuracy by always predicting the majority class. Recall, precision, F1, and precision-recall curves reveal how well the rare class is detected.',
    },
    {
      q: 'What does data lineage describe?',
      o: [
        'The origin, movement, and transformations applied to data across systems',
        'The physical network cables connecting database servers',
        'The list of employees who can request new laptops',
        'The encryption key length used by a storage array',
      ],
      a: 0,
      e: 'Data lineage tracks where data came from and how it changed, supporting troubleshooting, impact analysis, auditing, and trust in analytics.',
    },
    {
      q: 'What is the main purpose of data governance?',
      o: [
        'Define policies, ownership, and controls for data quality, security, and use',
        'Manually enter every record into a spreadsheet',
        'Increase the number of duplicate data sources',
        'Remove all access controls from analytics systems',
      ],
      a: 0,
      e: 'Data governance establishes accountability and standards so data is trustworthy, protected, and used consistently across the organization.',
    },
  ],

  project: [
    {
      q: 'What is the critical path in a project schedule?',
      o: [
        'The longest sequence of dependent tasks that determines the minimum project duration',
        'The list of tasks assigned to the project sponsor',
        'The shortest path through the work breakdown structure',
        'A backup plan used only when the project is late',
      ],
      a: 0,
      e: 'Delaying any task on the critical path delays the project finish unless the schedule is adjusted. Managers watch it closely because it governs overall duration.',
    },
    {
      q: 'In Scrum, what is the purpose of the sprint retrospective?',
      o: [
        'Inspect the team’s process and identify improvements for the next sprint',
        'Approve the annual budget for the organization',
        'Demonstrate completed work to stakeholders',
        'Rank backlog items by business value',
      ],
      a: 0,
      e: 'The retrospective focuses on how the team worked together and what to improve. Demonstrating completed work is the sprint review, and backlog refinement prioritizes items.',
    },
    {
      q: 'Which characteristic best describes an agile way of working?',
      o: [
        'Delivering in small increments with frequent feedback and adaptation',
        'Freezing all requirements before any work begins',
        'Avoiding customer involvement until final delivery',
        'Documenting every decision only after the project ends',
      ],
      a: 0,
      e: 'Agile approaches use short iterations, collaboration, and continuous feedback so plans and products can adapt as understanding improves.',
    },
    {
      q: 'What is a work breakdown structure (WBS)?',
      o: [
        'A hierarchical decomposition of project scope into manageable deliverables and work packages',
        'A list of team vacation dates',
        'A financial audit report',
        'A network diagram showing only critical tasks',
      ],
      a: 0,
      e: 'The WBS breaks the total scope into smaller components, creating a basis for estimating, assigning, and controlling work.',
    },
    {
      q: 'What is a stakeholder in a project?',
      o: [
        'Any person or group affected by or able to influence the project',
        'Only the person funding the project',
        'Only the members of the delivery team',
        'Only external government regulators',
      ],
      a: 0,
      e: 'Stakeholders include sponsors, customers, users, team members, suppliers, and others who affect or are affected by the project.',
    },
    {
      q: 'What does MVP mean in product development?',
      o: [
        'Minimum Viable Product: the smallest version that delivers value and enables learning',
        'Maximum Value Pricing: the highest price a market will accept',
        'Managed Vendor Process: an outsourcing approval workflow',
        'Mandatory Verification Plan: a final release checklist',
      ],
      a: 0,
      e: 'An MVP tests the riskiest assumptions with real users by releasing only enough functionality to deliver value and gather feedback.',
    },
    {
      q: 'In risk management, what is risk mitigation?',
      o: [
        'Taking action to reduce the probability or impact of a risk',
        'Accepting every risk without monitoring',
        'Ignoring risks that have low visibility',
        'Transferring all project work to the sponsor',
      ],
      a: 0,
      e: 'Mitigation reduces the likelihood or consequence of a threat. Other responses include avoiding, transferring, or accepting a risk.',
    },
    {
      q: 'What is the main purpose of a business case?',
      o: [
        'Justify an investment by explaining benefits, costs, risks, and options',
        'Record the minutes of daily stand-up meetings',
        'List every task in the project schedule',
        'Replace the need for stakeholder approval',
      ],
      a: 0,
      e: 'A business case demonstrates why an initiative is worth approving and provides a baseline for measuring expected value.',
    },
    {
      q: 'In Kanban, what is the main benefit of limiting work in progress (WIP)?',
      o: [
        'Improve flow and reduce cycle time by finishing work before starting more',
        'Guarantee that every team member has identical skills',
        'Eliminate the need for a visual board',
        'Prevent stakeholders from seeing status',
      ],
      a: 0,
      e: 'Excessive concurrent work creates bottlenecks and delays. WIP limits expose constraints and help teams complete items faster.',
    },
  ],

  finance: [
    {
      q: 'Which financial statement reports revenues and expenses over a period of time?',
      o: ['Income statement', 'Balance sheet', 'Statement of cash flows', 'Trial balance only'],
      a: 0,
      e: 'The income statement shows performance over a period by subtracting expenses from revenues. The balance sheet is a snapshot of assets, liabilities, and equity at a point in time.',
    },
    {
      q: 'What is the basic accounting equation?',
      o: ['Assets = Liabilities + Equity', 'Assets = Revenue - Expenses', 'Equity = Assets + Liabilities', 'Liabilities = Assets + Equity'],
      a: 0,
      e: 'The accounting equation reflects that a company’s resources (assets) are financed by creditors (liabilities) and owners (equity).',
    },
    {
      q: 'What is the primary purpose of an internal control system?',
      o: [
        'Safeguard assets and support reliable reporting and compliance',
        'Increase sales through advertising campaigns',
        'Eliminate the need for external audits',
        'Set the market price of company shares',
      ],
      a: 0,
      e: 'Internal controls are policies and procedures that reduce the risk of misstatement, fraud, and noncompliance.',
    },
    {
      q: 'Which accounting basis recognizes revenue when it is earned rather than when cash is received?',
      o: ['Accrual accounting', 'Cash accounting', 'LIFO accounting', 'Asset impairment'],
      a: 0,
      e: 'Accrual accounting records revenue when performance obligations are satisfied and expenses when incurred, matching activity to the correct period.',
    },
    {
      q: 'What risk does segregation of duties primarily reduce?',
      o: [
        'Errors and fraud that occur when one person controls an entire transaction',
        'Market competition from new entrants',
        'Foreign exchange translation differences',
        'Changes in customer preferences',
      ],
      a: 0,
      e: 'Separating authorization, custody, and recording prevents a single individual from both committing and concealing an irregularity.',
    },
    {
      q: 'What does a liquidity ratio measure?',
      o: [
        'A company’s ability to meet its short-term obligations',
        'The market share of a company’s product',
        'The number of employees per department',
        'The age of property and equipment',
      ],
      a: 0,
      e: 'Ratios such as the current ratio and quick ratio compare short-term assets with short-term liabilities to assess near-term solvency.',
    },
    {
      q: 'What is materiality in auditing and financial reporting?',
      o: [
        'Whether an omission or misstatement could influence the decisions of users',
        'The physical weight of inventory in a warehouse',
        'The number of years an asset has been owned',
        'The total amount of cash held in a bank account',
      ],
      a: 0,
      e: 'Materiality is judged from the perspective of users. Misstatements above the material threshold must be corrected or disclosed.',
    },
    {
      q: 'What is diversification in investment management?',
      o: [
        'Spreading investments across assets to reduce unsystematic risk',
        'Putting all funds into a single stock',
        'Borrowing more to increase leverage',
        'Guaranteeing a fixed return above inflation',
      ],
      a: 0,
      e: 'Diversification reduces exposure to any one security or sector. It cannot eliminate systematic market risk.',
    },
    {
      q: 'What is working capital?',
      o: ['Current assets minus current liabilities', 'Total revenue minus operating expenses', 'Share price multiplied by shares outstanding', 'Long-term debt plus equity'],
      a: 0,
      e: 'Working capital indicates short-term financial flexibility. A positive balance generally means current assets cover near-term obligations.',
    },
  ],

  marketing: [
    {
      q: 'What are the traditional 4 Ps of marketing?',
      o: ['Product, Price, Place, Promotion', 'People, Process, Profit, Platform', 'Plan, Produce, Publish, Promote', 'Product, Package, Positioning, Performance'],
      a: 0,
      e: 'The marketing mix coordinates product, price, distribution (place), and promotion so the offer meets the target market’s needs.',
    },
    {
      q: 'What is market segmentation?',
      o: [
        'Dividing a market into groups with shared needs, behaviors, or characteristics',
        'Selling one identical offer to every buyer',
        'Increasing the price of every product each quarter',
        'Reducing the number of distribution channels to one',
      ],
      a: 0,
      e: 'Segmentation lets marketers tailor offers and messages to meaningful groups rather than treating the entire market as identical.',
    },
    {
      q: 'What is a customer journey map?',
      o: [
        'A visual overview of customer interactions and experiences across touchpoints',
        'A floor plan of a retail store',
        'A list of internal IT assets',
        'A financial forecast of inventory purchases',
      ],
      a: 0,
      e: 'Journey maps document stages, channels, actions, and pain points so teams can improve experiences across the customer lifecycle.',
    },
    {
      q: 'What does a customer relationship management (CRM) system primarily help an organization do?',
      o: [
        'Manage customer interactions, pipeline, and data across the lifecycle',
        'Manufacture physical products',
        'Compute employee payroll taxes',
        'Route network packets between offices',
      ],
      a: 0,
      e: 'CRM platforms centralize contacts, opportunities, service cases, and communications so sales, marketing, and support teams share a consistent view.',
    },
    {
      q: 'What is lead nurturing?',
      o: [
        'Building relationships with prospects through relevant content over time',
        'Immediately discarding every new lead',
        'Sending the same generic email to everyone once',
        'Reducing product quality to lower costs',
      ],
      a: 0,
      e: 'Nurturing moves prospects forward by addressing their needs and questions across multiple interactions until they are ready to buy.',
    },
    {
      q: 'Which metric measures the percentage of customers who stop using a product during a given period?',
      o: ['Churn rate', 'Conversion rate', 'Click-through rate', 'Gross margin'],
      a: 0,
      e: 'Churn rate is lost customers divided by the customers at the start of the period. Lower churn reflects stronger retention.',
    },
    {
      q: 'What is A/B testing?',
      o: [
        'Comparing two variants with randomly assigned audiences to measure which performs better',
        'Sending every customer the same message twice',
        'Testing only the speed of a website server',
        'Ranking employees by sales volume',
      ],
      a: 0,
      e: 'A/B tests isolate the effect of a change by randomly splitting traffic between a control and a variant and comparing a defined outcome.',
    },
    {
      q: 'What is the purpose of a buyer persona?',
      o: [
        'A research-based profile of a target customer used to guide messaging and product decisions',
        'A legal contract signed during procurement',
        'A list of all products in inventory',
        'A financial statement showing marketing spend',
      ],
      a: 0,
      e: 'Personas summarize goals, challenges, and behaviors of a target segment so campaigns and experiences resonate with real customer needs.',
    },
    {
      q: 'In digital marketing analytics, what does attribution describe?',
      o: [
        'How credit for a conversion is assigned to marketing touchpoints',
        'How a database stores customer passwords',
        'How many servers host a website',
        'How products are shipped to warehouses',
      ],
      a: 0,
      e: 'Attribution models assign conversion credit across channels and interactions, helping teams evaluate which touchpoints contribute to outcomes.',
    },
  ],

  design: [
    {
      q: 'In graphic and web design, what does typography primarily control?',
      o: [
        'The arrangement and styling of text for readability and visual hierarchy',
        'The network bandwidth of a website',
        'The encryption of user passwords',
        'The billing cycle of a subscription',
      ],
      a: 0,
      e: 'Typography covers font choice, size, spacing, alignment, and hierarchy. Good typography makes content easier to scan and understand.',
    },
    {
      q: 'What is the main benefit of using layers in a design file?',
      o: [
        'Elements can be edited independently while preserving the original artwork',
        'The file no longer needs to be saved',
        'Colors are automatically converted to grayscale',
        'Every design becomes accessible by default',
      ],
      a: 0,
      e: 'Layers keep text, images, and effects separate so changes remain non-destructive and easy to revise.',
    },
    {
      q: 'Which color model is primarily intended for emissive screens such as monitors and phones?',
      o: ['RGB', 'CMYK', 'Pantone spot colors', 'Grayscale only'],
      a: 0,
      e: 'RGB is an additive color model that matches how screens emit red, green, and blue light. CMYK is subtractive and used mainly for print.',
    },
    {
      q: 'In responsive web design, what does a layout primarily adapt to?',
      o: [
        'Different viewport sizes and device capabilities',
        'The physical location of the web server',
        'The number of database tables',
        'The user’s email provider',
      ],
      a: 0,
      e: 'Responsive layouts use flexible grids, media queries, and fluid assets so content remains usable across phones, tablets, and desktops.',
    },
    {
      q: 'Why is alt text added to meaningful images on a website?',
      o: [
        'To describe the image for screen readers and when the image cannot load',
        'To increase the file size of the image',
        'To replace the page title in search engines',
        'To encrypt the image before storage',
      ],
      a: 0,
      e: 'Alternative text conveys the purpose of an image to assistive technology and provides a fallback when the image is unavailable.',
    },
    {
      q: 'What is the purpose of a reusable template in a content management system?',
      o: [
        'Apply a consistent layout and styling to many pages',
        'Store only database backup files',
        'Prevent authors from publishing content',
        'Replace the need for accessibility checks',
      ],
      a: 0,
      e: 'Templates define shared structure and presentation so content authors can publish consistent pages without rebuilding layouts.',
    },
    {
      q: 'In digital asset management, what is metadata?',
      o: [
        'Descriptive information that makes an asset easier to find, organize, and govern',
        'The raw pixels of an image only',
        'A backup copy stored on another server',
        'The physical dimensions of a monitor',
      ],
      a: 0,
      e: 'Metadata records attributes such as title, tags, author, rights, and usage history, enabling search, reuse, and rights management.',
    },
    {
      q: 'What does front-end development primarily focus on?',
      o: [
        'The user-facing interface and behavior that runs in the browser',
        'Physical network cabling inside a data center',
        'Payroll processing and tax reporting',
        'Database storage replication only',
      ],
      a: 0,
      e: 'Front-end developers build markup, styles, and client-side behavior, while integrating with APIs and back-end services.',
    },
    {
      q: 'In a web application, what is a cookie primarily used for?',
      o: [
        'Storing small pieces of state or preferences in the user’s browser',
        'Hosting the application’s database',
        'Assigning a permanent IP address to a server',
        'Encrypting all network traffic by itself',
      ],
      a: 0,
      e: 'Cookies let a browser retain session identifiers, preferences, or tracking data between requests, subject to privacy and security controls.',
    },
  ],

  software: [
    {
      q: 'What is an application programming interface (API)?',
      o: [
        'A defined contract that lets software components communicate and exchange data',
        'A physical port used to connect monitors',
        'A spreadsheet formula for calculating taxes',
        'A backup schedule for desktop computers only',
      ],
      a: 0,
      e: 'An API specifies operations, inputs, outputs, and protocols so independent systems can integrate without depending on internal implementation details.',
    },
    {
      q: 'What is the main goal of unit testing?',
      o: [
        'Verify individual components or functions in isolation',
        'Test the entire production network for outages',
        'Replace user acceptance testing completely',
        'Measure employee productivity',
      ],
      a: 0,
      e: 'Unit tests give fast feedback on small pieces of logic. Integration, system, and acceptance tests cover interactions and end-to-end behavior.',
    },
    {
      q: 'What does CI/CD automate in software delivery?',
      o: [
        'Building, testing, and delivering or deploying changes',
        'Hiring and onboarding software engineers',
        'Designing the company logo',
        'Negotiating vendor contracts',
      ],
      a: 0,
      e: 'Continuous integration merges and tests changes frequently, while continuous delivery or deployment automates release steps to reduce risk and lead time.',
    },
    {
      q: 'What is the purpose of a version control system?',
      o: [
        'Track changes to files, support branching, and enable collaboration',
        'Host production databases for customers',
        'Encrypt every laptop hard drive',
        'Replace continuous integration pipelines',
      ],
      a: 0,
      e: 'Version control records history and enables teams to work in parallel, review changes, and recover earlier revisions.',
    },
    {
      q: 'In object-oriented programming, what is encapsulation?',
      o: [
        'Bundling data and behavior together while hiding internal implementation details',
        'Copying the same code into every class',
        'Allowing any object to modify any field directly',
        'Converting every method into a global function',
      ],
      a: 0,
      e: 'Encapsulation exposes a controlled interface and protects internal state, making code easier to maintain and reason about.',
    },
    {
      q: 'What is a microservice architecture?',
      o: [
        'An application composed of independently deployable services aligned to business capabilities',
        'A single monolithic program with no modules',
        'A hardware design for microprocessors',
        'A spreadsheet shared by the finance team',
      ],
      a: 0,
      e: 'Microservices communicate through well-defined interfaces and can be deployed and scaled independently, trading simplicity for flexibility and operational complexity.',
    },
    {
      q: 'What problem does a message queue primarily solve?',
      o: [
        'Decoupling producers and consumers so work can be processed asynchronously',
        'Increasing screen resolution in browsers',
        'Eliminating the need for error handling',
        'Storing application source code revisions',
      ],
      a: 0,
      e: 'Queues buffer messages so services do not need to process requests at the same instant, improving resilience and smoothing load spikes.',
    },
    {
      q: 'What is a low-code development platform?',
      o: [
        'A visual environment with reusable components that requires little hand-written code',
        'A programming language that only runs on mainframes',
        'A tool that prevents business users from building apps',
        'A database engine with no user interface',
      ],
      a: 0,
      e: 'Low-code platforms accelerate delivery through visual modeling and prebuilt components while still allowing extensions for complex requirements.',
    },
    {
      q: 'Why is exception handling important in application code?',
      o: [
        'It lets the program respond to errors predictably and preserve diagnostic information',
        'It guarantees that errors will never occur',
        'It removes the need for logging and monitoring',
        'It makes all operations run faster',
      ],
      a: 0,
      e: 'Handling exceptions prevents uncontrolled crashes, supports graceful fallback, and records useful context for troubleshooting.',
    },
  ],

  enterprise: [
    {
      q: 'In an enterprise application implementation, what is user acceptance testing (UAT)?',
      o: [
        'Business users verify that the solution meets agreed requirements before go-live',
        'Developers measure CPU utilization under load',
        'Administrators reinstall the database engine',
        'Security auditors test firewall rules only',
      ],
      a: 0,
      e: 'UAT confirms the configured system works for real business scenarios and that users accept it as ready for production.',
    },
    {
      q: 'What is master data?',
      o: [
        'Core business entities such as customers, products, and suppliers shared across systems',
        'Temporary session data stored in a browser',
        'Log files generated by background jobs',
        'Backup tapes stored offsite',
      ],
      a: 0,
      e: 'Master data must stay consistent across applications. Poor master data quality causes duplication, reporting errors, and process failures.',
    },
    {
      q: 'Why should configuration changes be tested in a sandbox environment first?',
      o: [
        'To validate changes safely without disrupting production users',
        'To permanently replace all production systems',
        'To avoid documenting the change',
        'To make backups unnecessary',
      ],
      a: 0,
      e: 'A sandbox isolates experiments and testing from live data and users, reducing the risk of outages or data corruption.',
    },
    {
      q: 'In role-based access control, what is a role?',
      o: [
        'A collection of permissions assigned to users based on job responsibilities',
        'A list of failed login attempts',
        'A scheduled database backup',
        'A report showing monthly revenue',
      ],
      a: 0,
      e: 'Roles group permissions for a function, simplifying administration and helping ensure users receive only the access they need.',
    },
    {
      q: 'What is a workflow in a business application?',
      o: [
        'An automated sequence of tasks and approvals routed according to business rules',
        'A backup copy of a database',
        'A network cable layout diagram',
        'A pricing list for hardware accessories',
      ],
      a: 0,
      e: 'Workflows move work through defined stages and decision points, assigning tasks and enforcing approvals consistently.',
    },
    {
      q: 'Why is a cutover plan important during a system migration?',
      o: [
        'It coordinates timing, validation, and rollback steps to minimize disruption at go-live',
        'It replaces the need to migrate any data',
        'It prevents users from being trained on the new system',
        'It sets the salary of the project team',
      ],
      a: 0,
      e: 'A cutover plan sequences final data loads, checks, communications, and contingency actions so the transition is controlled.',
    },
    {
      q: 'In a multi-tenant cloud application, what does tenant isolation protect?',
      o: [
        'It prevents one customer’s data and actions from affecting another customer',
        'It increases the screen brightness for all customers',
        'It eliminates the need for authentication',
        'It stores all tenants in one shared user account',
      ],
      a: 0,
      e: 'Tenant isolation enforces boundaries in data, configuration, and access so tenants sharing infrastructure cannot read or alter each other’s resources.',
    },
    {
      q: 'What is the role of integration middleware between enterprise applications?',
      o: [
        'Connect systems by routing and transforming messages between different interfaces',
        'Provide physical power to data center racks',
        'Replace all business users with automation',
        'Store only static marketing images',
      ],
      a: 0,
      e: 'Middleware bridges protocol, format, and timing differences so applications can exchange data without tightly coupling their internals.',
    },
    {
      q: 'Why are audit logs important in enterprise systems?',
      o: [
        'They record who performed which action and when for security, compliance, and troubleshooting',
        'They make applications run without databases',
        'They automatically delete all user accounts',
        'They replace the need for access reviews',
      ],
      a: 0,
      e: 'Audit trails provide accountability and evidence for investigations and compliance, and they help diagnose unexpected changes.',
    },
  ],

  operations: [
    {
      q: 'What is demand forecasting?',
      o: [
        'Estimating future demand using historical data and market signals',
        'Counting the number of employees in a factory',
        'Auditing the company’s annual tax return',
        'Choosing a logo for a new product',
      ],
      a: 0,
      e: 'Accurate forecasts help organizations plan inventory, capacity, staffing, and procurement. Forecast error should be measured and reviewed regularly.',
    },
    {
      q: 'What is safety stock?',
      o: [
        'Extra inventory held to buffer against demand or supply variability',
        'Inventory reserved for employee personal use',
        'Finished goods already shipped to customers',
        'Raw material that has been scrapped',
      ],
      a: 0,
      e: 'Safety stock reduces stockout risk when demand spikes or replenishment is delayed. Too much safety stock ties up working capital.',
    },
    {
      q: 'Which of the following is an example of waste in a lean process?',
      o: ['Waiting time between process steps', 'Standard work instructions', 'Preventive maintenance', 'Customer feedback'],
      a: 0,
      e: 'Lean defines waste as activity that consumes resources without adding value for the customer. Waiting, excess inventory, and rework are common examples.',
    },
    {
      q: 'What is the bullwhip effect in a supply chain?',
      o: [
        'Small changes in customer demand cause increasingly large fluctuations upstream',
        'A method for reducing warehouse lighting costs',
        'A pricing strategy for luxury goods',
        'A law requiring equal inventory at every store',
      ],
      a: 0,
      e: 'Forecast updating, batch ordering, and limited information sharing can amplify demand variability as it moves from retailers to manufacturers and suppliers.',
    },
    {
      q: 'What does total cost of ownership (TCO) include?',
      o: [
        'Acquisition, operation, maintenance, and disposal costs over the asset’s life',
        'Only the initial purchase price',
        'Only the monthly electricity bill',
        'Only the resale value at the end of life',
      ],
      a: 0,
      e: 'TCO looks beyond purchase price to include support, consumables, downtime, upgrades, and end-of-life costs, supporting better sourcing decisions.',
    },
    {
      q: 'What is capacity planning?',
      o: [
        'Matching resources and production capability to expected demand',
        'Writing job descriptions for new hires',
        'Calculating income tax for the company',
        'Designing a social media campaign',
      ],
      a: 0,
      e: 'Capacity planning compares available people, equipment, and facilities with forecast demand so service levels are met without excessive idle capacity.',
    },
    {
      q: 'What is the main purpose of root cause analysis?',
      o: [
        'Find the underlying cause of a problem so it can be prevented from recurring',
        'Assign blame to an individual employee',
        'Document only the visible symptoms',
        'Close all incidents without investigation',
      ],
      a: 0,
      e: 'Root cause analysis uses structured methods such as the five whys and fishbone diagrams to identify systemic causes and effective corrective actions.',
    },
    {
      q: 'What is a service level agreement (SLA)?',
      o: [
        'A documented commitment defining expected service levels and responsibilities',
        'An internal policy for ordering office supplies',
        'A financial audit opinion',
        'A software license key',
      ],
      a: 0,
      e: 'An SLA sets measurable expectations such as availability, response time, and support responsibilities between a provider and customer.',
    },
    {
      q: 'What is the purpose of preventive maintenance?',
      o: [
        'Perform scheduled upkeep to reduce unexpected equipment failures',
        'Repair equipment only after it has completely failed',
        'Replace all equipment every month regardless of condition',
        'Increase production speed by skipping inspections',
      ],
      a: 0,
      e: 'Preventive maintenance follows planned intervals or condition data to avoid costly downtime and extend asset life.',
    },
  ],

  healthcare: [
    {
      q: 'What does patient confidentiality require in a clinical setting?',
      o: [
        'Share protected health information only with authorized people for care or legally permitted purposes',
        'Discuss patient details freely in public areas',
        'Post patient records on an open website',
        'Provide every patient’s chart to all staff regardless of role',
      ],
      a: 0,
      e: 'Confidentiality protects patient privacy and trust. Access should follow minimum necessary rules and applicable privacy regulations.',
    },
    {
      q: 'What is informed consent?',
      o: [
        'A patient agrees to a procedure after understanding its risks, benefits, and alternatives',
        'A doctor signs a form on the patient’s behalf without discussion',
        'A hospital bills the insurer before treatment',
        'A nurse records vital signs at admission',
      ],
      a: 0,
      e: 'Informed consent respects patient autonomy and requires adequate information, decision-making capacity, and voluntary agreement.',
    },
    {
      q: 'Which practice is most effective for reducing healthcare-associated infections?',
      o: [
        'Performing hand hygiene at the appropriate moments',
        'Reusing gloves without cleaning between patients',
        'Avoiding all cleaning of patient rooms',
        'Prescribing antibiotics to every patient',
      ],
      a: 0,
      e: 'Hand hygiene is a cornerstone of infection prevention and is emphasized by global patient safety programs.',
    },
    {
      q: 'What is triage in clinical care?',
      o: [
        'Prioritizing patients by urgency and severity when resources are limited',
        'Scheduling routine appointments six months ahead',
        'Assigning billing codes to insurance claims',
        'Ordering laboratory supplies for the week',
      ],
      a: 0,
      e: 'Triage identifies patients who need immediate attention so deteriorating or life-threatening conditions are treated first.',
    },
    {
      q: 'Evidence-based practice combines clinical expertise with what other elements?',
      o: [
        'The best available research evidence and patient values and preferences',
        'Hospital marketing goals and staff seniority',
        'Insurance reimbursement rates only',
        'Tradition and personal opinion only',
      ],
      a: 0,
      e: 'Evidence-based practice integrates research evidence, clinician expertise, and patient preferences and circumstances to guide care decisions.',
    },
    {
      q: 'What is a contraindication?',
      o: [
        'A situation in which a treatment or medication should not be used because it may cause harm',
        'A routine screening test for healthy adults',
        'A billing code for an emergency visit',
        'A normal expected side effect of a drug',
      ],
      a: 0,
      e: 'Contraindications identify patients or conditions where the risk of a treatment outweighs the benefit, so alternatives must be considered.',
    },
    {
      q: 'What does scope of practice define for a healthcare professional?',
      o: [
        'The activities and procedures the professional is authorized and competent to perform',
        'The number of patients seen each day',
        'The hospital’s annual budget',
        'The price of prescription medications',
      ],
      a: 0,
      e: 'Scope of practice is set by law, regulation, licensure, and organizational policy, and protects patients by ensuring appropriate competence.',
    },
    {
      q: 'Why is medication reconciliation important during care transitions?',
      o: [
        'It compares the patient’s medication list across settings to prevent omissions and errors',
        'It increases the number of medications prescribed',
        'It replaces the need for patient assessment',
        'It allows patients to order medications online',
      ],
      a: 0,
      e: 'Care transitions are high-risk points for medication errors. Reconciliation verifies what the patient actually takes and resolves discrepancies.',
    },
    {
      q: 'What does continuity of care mean?',
      o: [
        'Coordinated, consistent care over time across providers and settings',
        'Seeing a different unrelated provider for every concern with no shared record',
        'Providing care only during a single hospital stay',
        'Restricting all communication to written letters',
      ],
      a: 0,
      e: 'Continuity ensures patients experience coherent care as they move between clinicians, departments, and organizations, supported by good information sharing.',
    },
  ],

  service: [
    {
      q: 'What is the primary purpose of incident management?',
      o: [
        'Restore normal service as quickly as possible and minimize negative impact',
        'Identify the root cause of every problem before restoring service',
        'Approve all annual IT budgets',
        'Design new office furniture',
      ],
      a: 0,
      e: 'Incident management focuses on rapid restoration, using workarounds if needed. Problem management then investigates underlying causes.',
    },
    {
      q: 'How does a problem differ from an incident?',
      o: [
        'An incident is an unplanned interruption or degradation; a problem is the underlying cause of one or more incidents',
        'A problem only affects hardware, while an incident only affects software',
        'An incident is always planned, while a problem is always unplanned',
        'There is no difference between them',
      ],
      a: 0,
      e: 'Multiple incidents can share one problem. Resolving the problem reduces the likelihood and impact of future incidents.',
    },
    {
      q: 'What is the purpose of change enablement?',
      o: [
        'Manage changes to services so benefits are realized while risk is controlled',
        'Prevent any change from ever being made',
        'Assign all changes to external auditors',
        'Replace incident management completely',
      ],
      a: 0,
      e: 'Change enablement assesses, authorizes, schedules, and reviews changes, balancing speed and innovation with stability and compliance.',
    },
    {
      q: 'In service management, what is a configuration item (CI)?',
      o: [
        'Any component that must be managed to deliver a service',
        'A customer complaint ticket only',
        'A financial invoice from a supplier',
        'A marketing brochure',
      ],
      a: 0,
      e: 'Configuration items include hardware, software, networks, documentation, and services recorded in a configuration management system and related to one another.',
    },
    {
      q: 'What is the primary role of a service desk?',
      o: [
        'Act as the single point of contact for users to report issues and request services',
        'Build physical server racks',
        'Write all application source code',
        'Set the organization’s marketing strategy',
      ],
      a: 0,
      e: 'The service desk captures, categorizes, prioritizes, and communicates on requests and incidents, routing specialist work when needed.',
    },
    {
      q: 'What is a known error?',
      o: [
        'A problem with a documented root cause and workaround that is not yet permanently resolved',
        'Any incident that has already been closed',
        'A password that has been shared with the team',
        'A planned change that was approved',
      ],
      a: 0,
      e: 'Recording known errors and workarounds helps support teams restore service faster while permanent resolution is pending.',
    },
    {
      q: 'What does a service catalog typically describe?',
      o: [
        'Available services with descriptions, owners, and how users can request them',
        'The salary bands of every employee',
        'The physical layout of the data center',
        'The source code of internal applications',
      ],
      a: 0,
      e: 'A service catalog makes services discoverable and sets expectations for request, delivery, and support.',
    },
    {
      q: 'What is the difference between a service level agreement (SLA) and an operational level agreement (OLA)?',
      o: [
        'An SLA commits service levels to a customer; an OLA is an internal agreement between support teams',
        'An SLA is only for internal teams; an OLA is only for customers',
        'They are two names for the same external contract',
        'An OLA defines software licenses; an SLA defines hardware warranties',
      ],
      a: 0,
      e: 'SLAs describe customer-facing commitments, while OLAs coordinate internal responsibilities needed to meet those commitments.',
    },
    {
      q: 'What is continual improvement in service management?',
      o: [
        'Ongoing identification and implementation of improvements to services and practices',
        'A one-time project that ends after go-live',
        'A process for disciplining employees',
        'A method for reducing all service levels',
      ],
      a: 0,
      e: 'Continual improvement uses feedback, metrics, and reviews to make services more effective, efficient, and aligned with business needs.',
    },
  ],

  management: [
    {
      q: 'Which description best matches SMART goals?',
      o: [
        'Specific, Measurable, Achievable, Relevant, and Time-bound',
        'Simple, Manual, Annual, Reactive, and Temporary',
        'Strategic, Monetary, Aggressive, Risky, and Timed',
        'Structured, Managed, Approved, Reviewed, and Tracked',
      ],
      a: 0,
      e: 'SMART criteria help turn intentions into clear goals that can be tracked and achieved within a defined timeframe.',
    },
    {
      q: 'What is the main purpose of a performance appraisal?',
      o: [
        'Provide structured feedback and align individual development with objectives',
        'Rank employees solely by tenure',
        'Replace all ongoing coaching conversations',
        'Set product prices for the coming year',
      ],
      a: 0,
      e: 'Appraisals review results and behaviors against expectations and identify development needs. They work best alongside regular feedback.',
    },
    {
      q: 'What is active listening?',
      o: [
        'Fully concentrating on, understanding, and responding thoughtfully to the speaker',
        'Planning a reply while the other person is talking',
        'Interrupting to finish the conversation faster',
        'Listening only to facts and ignoring feelings',
      ],
      a: 0,
      e: 'Active listening includes attention, clarifying questions, and reflection to confirm understanding and build trust.',
    },
    {
      q: 'What is a key principle of effective change management?',
      o: [
        'Engage stakeholders and communicate the purpose and benefits early and repeatedly',
        'Announce changes only after implementation is complete',
        'Avoid input from people affected by the change',
        'Assume everyone will adapt automatically',
      ],
      a: 0,
      e: 'People support change more readily when they understand the rationale, have a voice, and receive clear communication and support.',
    },
    {
      q: 'What is delegation?',
      o: [
        'Assigning a task along with appropriate responsibility and authority to another person',
        'Doing every task personally to keep control',
        'Handing over a task while withholding all necessary information',
        'Removing accountability from both manager and employee',
      ],
      a: 0,
      e: 'Effective delegation matches tasks to capability, clarifies outcomes and boundaries, and provides support while maintaining accountability.',
    },
    {
      q: 'Which statement best distinguishes leadership from management?',
      o: [
        'Leadership sets direction and inspires change; management coordinates resources and execution',
        'Leadership only manages budgets; management only gives speeches',
        'They are identical and cannot overlap',
        'Management is only for executives; leadership is only for new hires',
      ],
      a: 0,
      e: 'Both are valuable and often overlap. Leaders create vision and commitment, while managers plan, organize, and control work.',
    },
    {
      q: 'What is the primary goal of employee onboarding?',
      o: [
        'Help new employees become productive and integrated into the role and culture',
        'Delay access to tools for several months',
        'Replace all job-specific training',
        'Collect personal social media passwords',
      ],
      a: 0,
      e: 'Good onboarding clarifies expectations, provides tools and training, and connects new hires with colleagues and organizational values.',
    },
    {
      q: 'What is a conflict of interest?',
      o: [
        'A situation where personal interests could improperly influence professional decisions',
        'A disagreement between two sports teams',
        'Any meeting where participants debate ideas',
        'A pricing discount offered to all customers',
      ],
      a: 0,
      e: 'Conflicts of interest should be disclosed and managed so decisions remain objective and in the organization’s best interest.',
    },
    {
      q: 'What does a SWOT analysis examine?',
      o: [
        'Strengths, Weaknesses, Opportunities, and Threats',
        'Sales, Wages, Operations, and Taxes',
        'Strategy, Workflow, Objectives, and Timeline',
        'Staff, Workspace, Output, and Technology',
      ],
      a: 0,
      e: 'SWOT organizes internal strengths and weaknesses alongside external opportunities and threats to inform planning and strategy.',
    },
  ],
  insurance: [
    {
      q: 'What is the primary purpose of life insurance?',
      o: [
        'Provide a death benefit to named beneficiaries when the insured dies',
        'Pay the policyowner a salary while they are alive',
        'Replace health insurance for routine medical care',
        'Guarantee approval for a mortgage',
      ],
      a: 0,
      e: 'Life insurance protects the people who depend on the insured by paying a stated benefit to named beneficiaries when the insured dies.',
    },
    {
      q: 'What does insurable interest require when applying for insurance?',
      o: [
        'A financial or legal interest in preserving the life or property being insured',
        'A promise to buy the policy for at least ten years',
        'Ownership of shares in the insurance company',
        'Residence in the same state as the insurer',
      ],
      a: 0,
      e: 'Insurable interest prevents speculative insurance by requiring that the applicant would suffer a genuine financial or legal loss if the insured event occurred.',
    },
    {
      q: 'What is the main purpose of underwriting?',
      o: [
        'Assess risk and decide whether to insure an applicant and at what classification',
        'Collect past-due premiums from existing policyholders',
        'Invest the insurer reserves in the stock market',
        'Market new policies to current customers',
      ],
      a: 0,
      e: 'Underwriters evaluate health, lifestyle, occupation and other risk factors to classify applicants and set fair, consistent coverage terms.',
    },
    {
      q: 'What does the grace period in an insurance policy provide?',
      o: [
        'A period after the premium due date during which coverage remains in force',
        'A waiting period before a new claim can be submitted',
        'Extra time for the insurer to deny a claim',
        'A discount on the next premium payment',
      ],
      a: 0,
      e: 'During the grace period the policy stays active even though the premium is late, giving the policyowner time to pay before coverage lapses.',
    },
    {
      q: 'In a health insurance plan, what is a deductible?',
      o: [
        'The amount the insured pays out of pocket before the plan begins sharing covered costs',
        'The monthly amount paid to keep the policy active',
        'The total amount the insurer will pay for a lifetime of care',
        'A penalty charged for cancelling a policy early',
      ],
      a: 0,
      e: 'A deductible is the initial share of covered medical expenses the insured must pay each period before the insurer begins paying its share.',
    },
    {
      q: 'Which duty does an insurance producer owe when handling premiums for an insurer?',
      o: [
        'Hold premiums in trust and remit them promptly to the insurer',
        'Keep premiums in a personal account until a claim is filed',
        'Use premiums to pay agency expenses before remitting what remains',
        'Return premiums only after the policy term ends',
      ],
      a: 0,
      e: 'Producers act in a fiduciary capacity with premium funds, which must be kept separate and remitted according to the insurer agreement and state rules.',
    },
    {
      q: 'What is the role of a claims adjuster?',
      o: [
        'Investigate the loss, evaluate coverage and recommend a fair settlement',
        'Sell new policies to the claimant',
        'Set the premium rates for the insurer',
        'Write the policy wording used by underwriters',
      ],
      a: 0,
      e: 'Adjusters examine evidence, verify coverage and damages, and determine an appropriate claim payment under the policy terms.',
    },
    {
      q: 'Which statement best compares whole life and term life insurance?',
      o: [
        'Whole life provides lifetime coverage and cash value, while term life covers a set period with no cash value',
        'Term life lasts a lifetime, while whole life covers only ten years',
        'Both policies last for one year and have no cash value',
        'Whole life is always cheaper than term life for the same death benefit',
      ],
      a: 0,
      e: 'Whole life is permanent coverage with a savings component, while term insurance provides pure protection for a specified number of years.',
    },
    {
      q: 'Why must an applicant receive disclosures when replacing an existing life insurance policy?',
      o: [
        'Replacement may involve new surrender charges, a new contestability period and higher costs',
        'State law requires the old policy to be cancelled before a new one can be discussed',
        'Insurers are required to refund all past premiums on the old policy',
        'The new policy automatically keeps the old policy cash value',
      ],
      a: 0,
      e: 'Replacement disclosures help consumers compare the new policy with the existing one and understand costs, surrender charges and loss of benefits.',
    },
    {
      q: 'How does a coinsurance clause usually work in a health insurance policy?',
      o: [
        'The insurer and insured split covered costs according to a stated percentage after the deductible',
        'The insured pays the full cost of all covered services until the annual limit is reached',
        'The insurer pays a fixed dollar amount for every medical visit',
        'The insured receives a refund when claims are lower than expected',
      ],
      a: 0,
      e: 'Coinsurance is cost sharing stated as percentages, such as the insurer paying 80% and the insured paying 20% of covered charges after the deductible.',
    },
    {
      q: 'Who is the beneficiary of a life insurance policy?',
      o: [
        'The person or entity named to receive the policy proceeds',
        'The licensed producer who sold the policy',
        'The underwriter who approved the application',
        'The state insurance department that regulates the insurer',
      ],
      a: 0,
      e: 'The beneficiary is designated by the policyowner and receives the death benefit directly, outside the insured estate unless the estate is named.',
    },
    {
      q: 'What is a material misrepresentation on an insurance application?',
      o: [
        'A false or misleading statement that could affect the insurer decision to issue or rate the policy',
        'A harmless typo in the spelling of the applicant street name',
        'A request to change the beneficiary after the policy is issued',
        'A payment made one day after the premium due date',
      ],
      a: 0,
      e: 'Material misrepresentations concern facts the insurer relies on when underwriting and may allow the insurer to rescind coverage or deny a claim.',
    },
  ],
  governance: [
    {
      q: 'What is the primary purpose of internal audit?',
      o: [
        'Provide independent, objective assurance and advice that adds value and improves operations',
        'Prepare the organization financial statements for external filing',
        'Approve every business transaction before it is executed',
        'Manage the organization day-to-day information technology systems',
      ],
      a: 0,
      e: 'Internal audit evaluates risk management, control and governance processes and gives independent assurance to the board and management.',
    },
    {
      q: 'How does the Three Lines Model describe risk and control responsibilities?',
      o: [
        'Management owns risk, oversight functions monitor it, and internal audit provides independent assurance',
        'Internal audit owns all risks, management monitors them, and the board executes controls',
        'External auditors run daily operations and management provides assurance',
        'Only the compliance team is responsible for risk and controls',
      ],
      a: 0,
      e: 'The model separates operational ownership, risk and compliance oversight, and independent assurance so responsibilities are clear and effective.',
    },
    {
      q: 'What is the main objective of IT governance?',
      o: [
        'Ensure information technology supports business objectives while balancing risk and resource use',
        'Maximize the number of software features delivered each quarter',
        'Replace executive management in technology purchasing decisions',
        'Eliminate all technology risk from the organization',
      ],
      a: 0,
      e: 'IT governance establishes direction, accountability and oversight so technology investments and risks align with enterprise goals.',
    },
    {
      q: 'What is COBIT used for?',
      o: [
        'A framework that helps enterprises govern and manage information and technology',
        'A programming language for building financial reporting systems',
        'A certification exam for database administrators only',
        'A pricing model for cloud computing services',
      ],
      a: 0,
      e: 'COBIT provides globally accepted principles, practices and tools for governing and managing enterprise information and technology.',
    },
    {
      q: 'What is the purpose of a risk assessment?',
      o: [
        'Identify, analyze and prioritize risks before selecting controls',
        'Confirm that every identified risk has been eliminated',
        'Document past losses so they can be reimbursed by insurance',
        'Replace internal controls with management judgment',
      ],
      a: 0,
      e: 'Risk assessment helps an organization understand which uncertainties matter most and where controls should be designed and tested.',
    },
    {
      q: 'What is residual risk?',
      o: [
        'The risk that remains after controls have been implemented',
        'The risk that exists before any controls are considered',
        'The total cost of all controls in the risk register',
        'The risk transferred completely to an external insurer',
      ],
      a: 0,
      e: 'Residual risk is what remains after management applies controls or other risk responses, and it should be accepted or addressed by management.',
    },
    {
      q: 'What does the principle of data minimization require?',
      o: [
        'Collect and retain only personal data needed for a specified lawful purpose',
        'Store all available customer data indefinitely in case it becomes useful',
        'Share personal data with every department to improve efficiency',
        'Use anonymous data only when required by an auditor',
      ],
      a: 0,
      e: 'Data minimization limits collection and retention to what is necessary for the stated purpose, reducing privacy risk and regulatory exposure.',
    },
    {
      q: 'What does a SOC 2 examination report on?',
      o: [
        'Controls relevant to security, availability, processing integrity, confidentiality or privacy',
        'The accuracy of a company income tax return',
        'The market value of a company intellectual property portfolio',
        'Compliance with local fire and building safety codes',
      ],
      a: 0,
      e: 'SOC 2 reports are independent examinations of a service organization controls against trust services criteria selected for the engagement.',
    },
    {
      q: 'Which quality makes audit evidence reliable enough to support an audit conclusion?',
      o: [
        'It is sufficient in amount and appropriate in relevance and reliability',
        'It comes only from management verbal explanations',
        'It is collected after the audit report is published',
        'It is limited to documents created by the auditor',
      ],
      a: 0,
      e: 'Auditors need sufficient appropriate evidence, meaning enough quantity and the right quality, to support their conclusions and report.',
    },
    {
      q: 'Why is segregation of duties an important internal control?',
      o: [
        'It divides tasks so no single person can initiate, authorize and record a transaction',
        'It allows one trusted employee to handle all cash receipts and recordkeeping',
        'It reduces the number of employees needed in the finance department',
        'It guarantees that fraud can never occur in an organization',
      ],
      a: 0,
      e: 'Separating incompatible duties reduces the opportunity for errors or fraud by ensuring that more than one person is involved in a transaction.',
    },
    {
      q: 'What is a key risk indicator?',
      o: [
        'A metric that signals increasing exposure to a risk so management can act early',
        'A password used to access the risk management system',
        'A financial ratio required by external auditors every year',
        'A list of every incident that occurred in the previous year',
      ],
      a: 0,
      e: 'Key risk indicators are forward-looking measures that help management spot rising risk exposure before losses occur.',
    },
    {
      q: 'What is the main purpose of a privacy impact assessment?',
      o: [
        'Identify and reduce privacy risks in a project or system that handles personal data',
        'Calculate the market value of a company customer database',
        'Replace the need for a data protection officer',
        'Audit the financial statements of a technology vendor',
      ],
      a: 0,
      e: 'A privacy impact assessment reviews how personal data is collected, used, shared and protected, and recommends controls to address identified risks.',
    },
  ],
};

const RULES = [
  [
    'healthcare',
    /\b(?:health|healthcare|medical|clinical|nursing|nurse|patient|pharmacy|pharmac|hospital|physician|dental|dentist|acsm|exercise physiology|ccrn|himss|hipaa|behavioral|therapy|therapist|emergency medical|paramedic|nutrition|dietitian|anatomy|pathology|radiology|oncology|coding specialist|medical coder)\b/i,
  ],
  [
    'security',
    /\b(?:security|cyber|cybersecurity|hacking|hacker|penetration|pentest|pen testing|firewall|threat|vulnerab|forensic|malware|ransomware|encryption|cryptograph|identity|access management|iam|soc|siem|zero trust|privacy|data loss|checkpoint|check point|palo alto|fortinet|cyberark|carbon black|endpoint|edr|xdr|cissp|ccsp|ceh|eccouncil|ec-council|casb|dlp|pki|hsm|incident response|guardium|qradar|verify|securid|netwitness|data protection|surveillance|physical security)\b/i,
  ],
  [
    'data',
    /\b(?:analytics|big data|database|databases|data science|data engineering|data engineer|data analytics|data warehouse|data modeling|data model|data governance|data integration|data architecture|data management|data quality|data analysis|data fabric|data lake|data mining|data architect|data analyst|sql|nosql|mysql|postgres|mongodb|db2|informix|snowflake|databricks|qlik|sas|pentaho|business intelligence|power bi|tableau|informatica|machine learning|deep learning|artificial intelligence|generative ai|ai|ml|llm|prompt engineering|agentic|modelops|mlops|statistics|predictive|arcgis|gis|gaussdb|intelligent computing|intelligent vision)\b/i,
  ],
  [
    'design',
    /\b(?:creative cloud|creative|graphic design|visual design|web design|design & layout|design and layout|layout|typography|photoshop|illustrator|indesign|premiere|after effects|acrobat|document cloud|experience manager|aem|front-end|frontend|html|css|ui|ux|user experience|animation|autocad|revit|workfront|framemaker|captivate|robohelp|technical communication|web-based|web based)\b/i,
  ],
  [
    'finance',
    /\b(?:finance|financial|financials|accounting|accountant|audit|auditing|payroll|tax|taxation|treasury|credit|banking|bank|fraud|investment|investments|securities|insurance|wealth|estate planning|merger|acquisition|economics|actuar|underwriting|loan|mortgage|compliance|regulatory|aml|anti-money|financial crime|bookkeep|budget|cost accounting|fixed income|derivatives|asset management|risk professional|credit risk|market risk|cfa|frm|cipm|caia|cpa|cma|cfe|fraud examiner)\b/i,
  ],
  [
    'project',
    /\b(?:project|agile|scrum|kanban|pmp|pmi|prince2|program management|portfolio management|safe|six sigma|lean|business analysis|business analyst|requirements|change management|bpmn|workflow|togaf|archimate|enterprise architect|process management|process modeling|process modelling|business process|product owner|product management|release train|devops foundation|risk management|quality management|testing|tester|istqb|test automation|test analyst|test manager|scrum master|pmi-acp|pmi-rmp|pmi-pba|capm)\b/i,
  ],
  [
    'marketing',
    /\b(?:marketing|sales?|selling|salesforce|advertising|marketo|campaign|campaigns|audience|customer|customer experience|commerce|ecommerce|e-commerce|retail|merchandis|brand|crm|hubspot|dynamics 365|service cloud|order management|revenue|digital marketing|social media|seo|content marketing|experience cloud|marketing cloud|commerce cloud|community cloud|field service|sales cloud|servicenow customer|adobe target|adobe campaign|adobe commerce|adobe marketo|magento|cx commerce|cx sales|responsys|eloqua|pre[- ]?sales?)\b/i,
  ],
  [
    'cloud',
    /\b(?:cloud|aws|azure|google cloud|gcp|openstack|vmware|vsphere|esxi|virtual|virtualization|vdi|citrix|horizon|hybrid|multicloud|multi-cloud|kubernetes|k8s|openshift|containers?|docker|terraform|ansible|devops|sre|serverless|datacenter|data center|storage|backup|ceph|gluster|netapp|dell|hpe|nutanix|veeam|veritas|infoscale|sd-wan|nsx|telco cloud|nfv|cloudops|linux|red hat|rhel|ubuntu|suse|unix|system administration|windows server|active directory|exchange server|server administration|servers?|openstack|cloud foundry|hyperledger|ibm cloud|websphere|cloud pak|google workspace|microsoft 365|office 365|oci|oracle cloud infrastructure|alibaba cloud)\b/i,
  ],
  [
    'networking',
    /\b(?:network|networks|networking|routing|switching|wireless|wi-fi|wifi|lan|wan|wlan|bgp|dns|dhcp|tcp|mpls|optical|packet|routers?|switch(?:es)?|juniper|nokia|avaya|f5|big-ip|bicsi|rcdd|avixa|audiovisual|telecom|5g|4g|lte|antenna|signal|contact center|unified communications|session border|voice|sd-wan|access point|wireless design|cisco|aruba|datacom|transmission|microwave|ran|rno|rnp|gsm|wcdma|cdma|iot|carrier ip|sdn|network energy|fttx|ftth|access network|ip|pon|olt|gpon|xgpon|broadband|radio access|core network)\b/i,
  ],
  [
    'software',
    /(?:\b(?:developer|development|software|programming|programmer|application|applications|java|python|javascript|php|xml|api|microservice|microservices|integration|mule|heroku|low-code|low code|pega|appian|outsystems|mulesoft|automation|scripting|git|github|qt|flutter|android|ios|mobile app|full stack|full-stack|backend|back-end|agile developer|certified professional programmer|coded|power platform|power apps|power automate|salesforce developer|servicenow developer|app development|application development|web development|computer science|data structures|algorithms|oop|object-oriented)\b|(?<!\w)c\+\+(?!\w)|(?<!\w)c#(?!\w)|(?<!\w)\.net(?!\w))/i,
  ],
  [
    'service',
    /\b(?:itil|it service|service management|servicenow|incident|incident management|problem management|change enablement|service desk|service level|service operation|service transition|service strategy|service design|continual improvement|deployment management|release management|knowledge management|asset management|it asset|itsm)\b/i,
  ],
  [
    'operations',
    /\b(?:supply chain|logistics|procurement|inventory|warehouse|warehousing|manufacturing|production|operations|operational|facility|facilities|planning and scheduling|scheduling|maintenance|reliability|safety|construction|quality|process safety|project controls|cost engineer|estimating|materials|distribution|transportation|shipping|aviation|aircraft|pilot|drone|uav|maritime|automotive|energy|oil and gas|corrosion|pipeline|welding|electrical|mechanical|hvac|plumbing|carpentry)\b/i,
  ],
  [
    'enterprise',
    /\b(?:oracle|sap|ibm|workday|pega|salesforce|dynamics|business central|erp|hcm|scm|eam|maximo|tririga|openpages|datapower|api connect|websphere|lotus|domino|notes|tivoli|watson|mq|db2|informix|netcool|sterling|curam|successfactors|ariba|concur|fieldglass|hybris|commerce|marketing cloud|sales cloud|service cloud|experience cloud|mulesoft|tableau|cognos|jazz|rational|urban code|instana|apptio|turbonomic|secrets manager|verify|storage protect|spectrum|flashsystem|power systems|ibm i|z systems|microsoft dynamics|power platform|blockchain|hyperledger)\b/i,
  ],
  [
    'management',
    /\b(?:management|manager|leadership|leader|human resources|hr|talent|learning|training|trainer|coaching|professional|consultant|strategy|strategic|business|governance|administration|administrator|entrepreneur|hospitality|hotel|tourism|event|customer service|banking|relationship|communications|writing|technical writer|instructor|teacher|education|salesforce certified|architect)\b/i,
  ],
];

export function categoryForExam(exam) {
  if (exam?.quizCategory && BANKS[exam.quizCategory]) return exam.quizCategory;
  const haystack = [
    exam.fullName,
    exam.examCode,
    exam.slug,
    exam.vendorSlug,
    exam.vendorName,
  ]
    .filter(Boolean)
    .join(' ');
  for (const [category, pattern] of RULES) {
    if (pattern.test(haystack)) return category;
  }
  return 'management';
}

export function buildGeneratedQuiz(exam, size = 5) {
  const category = categoryForExam(exam);
  const bank = BANKS[category] || BANKS.management;
  const seedKey = `${exam.vendorSlug || exam.vendorName || ''}/${exam.slug || exam.examCode || exam.fullName || ''}`;
  const rng = mulberry32(stableHash(seedKey));
  const picked = shuffled(bank, rng).slice(0, Math.min(size, bank.length));
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  return picked.map((item) => {
    const correctText = item.o[item.a];
    const ordered = shuffled(item.o, rng);
    const options = ordered.map((text, index) => ({ key: letters[index], text }));
    const answer = options.find((option) => option.text === correctText)?.key || 'A';
    return {
      question: [item.q],
      options,
      answer,
      explanation: [item.e],
    };
  });
}

export const GENERATED_QUIZ_CATEGORIES = Object.keys(BANKS);
