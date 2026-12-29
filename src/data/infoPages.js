export const SUPPORT_CONTACTS = {
  support: 'support@braindumpsstore.com',
  sales: 'sales@braindumpsstore.com',
  dmca: 'dmca@braindumpsstore.com',
};

export const FAQ_CATEGORIES = [
  {
    id: 'general',
    label: 'General Questions',
    shortLabel: 'General',
    blurb: 'Products, certifications and getting started.',
  },
  {
    id: 'support',
    label: 'Support & Updates',
    shortLabel: 'Support & Updates',
    blurb: 'Licensing, free updates and keeping material current.',
  },
  {
    id: 'payment',
    label: 'Payment & Downloads',
    shortLabel: 'Payment & Downloads',
    blurb: 'Checkout, study formats, bundles and accessing your files.',
  },
  {
    id: 'security',
    label: 'Website Security',
    shortLabel: 'Website Security',
    blurb: 'How we protect your data and payments.',
  },
  {
    id: 'misc',
    label: 'Miscellaneous',
    shortLabel: 'Miscellaneous',
    blurb: 'Refunds, discounts, system requirements and more.',
  },
];

export const FAQ_ITEMS = [
  // General
  {
    id: 'what-do-you-sell',
    category: 'general',
    q: 'What do you sell or provide?',
    a: 'BrainDumpsStore provides certification exam preparation material for hundreds of vendors. Every exam pack is available as a downloadable PDF, a Desktop Practice Test, a Web-based Practice Test, or a money-saving Bundle that combines PDF + Desktop Practice Test.',
    links: [{ label: 'Browse all vendors', to: '/vendors' }],
  },
  {
    id: 'do-you-provide-certification',
    category: 'general',
    q: 'Do you provide certifications or exam vouchers?',
    a: 'No — we only provide exam preparation material. To enroll in a certification exam and get certified, register directly with the exam owner or an approved testing provider such as Pearson VUE or Prometric.',
  },
  {
    id: 'which-certification',
    category: 'general',
    q: 'Which certification is best for me?',
    a: 'We do not offer career consultancy, but our vendor pages make it easy to compare exams, read details and try a free demo quiz. Certification communities and the official vendor websites are also great places to research career paths.',
  },
  {
    id: 'pass-with-material-only',
    category: 'general',
    q: 'Can I pass my real exam using only BrainDumpsStore material?',
    a: 'Thousands of learners prepare with our question banks. Study consistently for at least two weeks before exam day, start with the free demo, and review every explanation in the practice test. Our Guarantee & Refund Policy backs that confidence.',
    links: [{ label: 'Read the guarantee', to: '/guarantee' }],
  },
  {
    id: 'free-demo',
    category: 'general',
    q: 'Is there a free demo, and do I need an account?',
    a: 'Yes. Every exam includes a free demo quiz that you can start without creating an account. Try up to five questions with instant scoring and detailed explanations before you decide to buy.',
  },

  // Support & Updates
  {
    id: 'support-validity',
    category: 'support',
    q: 'How long is my product supported?',
    a: 'Every purchase includes 90 days of product support and free updates from the date of purchase. After that period you can extend update and support access for another 90 days at 50% of the product price.',
  },
  {
    id: 'update-frequency',
    category: 'support',
    q: 'How often are your products updated?',
    a: 'There is no fixed update calendar because vendors change their exam syllabi at different times. Whenever an exam changes, we refresh the affected question bank and make the updated version available in your account.',
  },
  {
    id: 'updates-free',
    category: 'support',
    q: 'Are updates free?',
    a: 'Yes — updates are free for 90 days from the date of purchase. After 90 days you can renew update and support access for another 90 days at a 50% discount. If you choose not to renew, access to new updates ends automatically.',
  },
  {
    id: 'how-to-get-updates',
    category: 'support',
    q: 'How do I receive my free updates?',
    a: 'Sign in to your account and open your order. You will find the latest version of your purchased product there, ready to download whenever an update is released.',
    links: [{ label: 'Sign in to your account', to: '/register' }],
  },
  {
    id: 'old-version-downloaded',
    category: 'support',
    q: 'An update was released, but I still download the old version. What should I do?',
    a: 'The old version is probably cached on your device. Delete any previously downloaded copies, restart your computer, clear your browser cache, and then download the product again from your account.',
  },
  {
    id: 'fewer-questions',
    category: 'support',
    q: 'Why does my product show fewer questions than before?',
    a: 'During updates we remove outdated or duplicated questions that no longer match the live exam. A leaner, more relevant set of questions means less wasted study time and better preparation.',
  },
  {
    id: 'extend-expired-license',
    category: 'support',
    q: 'Can I extend support after my license expires?',
    a: 'Yes. You can renew an expired license from your account at a 30% discount to get another 90 days of updates and support. If you have any trouble renewing, our support team will help you sort it out.',
    links: [{ label: 'Contact support', to: '/contact' }],
  },

  // Payment & Downloads
  {
    id: 'payment-methods',
    category: 'payment',
    q: 'Which payment methods do you accept?',
    a: 'We accept all major credit and debit cards as well as PayPal. Every checkout page is protected with SSL encryption so your payment details stay secure.',
  },
  {
    id: 'when-can-i-download',
    category: 'payment',
    q: 'When can I download my product after paying?',
    a: 'Right away. Once your payment is confirmed and you receive the confirmation email, your purchase is available to download from your account immediately.',
  },
  {
    id: 'where-to-download',
    category: 'payment',
    q: 'Where can I find my downloads?',
    a: 'Sign in to your account and open your order details. Each format you own has its own download button, so you can grab your files whenever you need them.',
    links: [{ label: 'Go to your account', to: '/register' }],
  },
  {
    id: 'format-differences',
    category: 'payment',
    q: 'What is the difference between the PDF, Desktop, Web and Bundle formats?',
    a: 'PDF Version is a portable question-and-answer document you can read on any device. Desktop Practice Test is an exam simulator for Windows and macOS with timed and untimed modes, performance graphs and unlimited attempts. Web-based Practice Test runs in any modern browser with nothing to install. Bundle combines PDF + Desktop Practice Test at the best price.',
    links: [{ label: 'Compare formats on any exam page', to: '/vendors' }],
  },
  {
    id: 'bundle-savings',
    category: 'payment',
    q: 'Can I save money with a Bundle?',
    a: 'Yes. The Bundle combines the PDF Version and the Desktop Practice Test for $99 — $35 less than buying both formats separately. The Web-based Practice Test is also available on its own for $69.',
  },
  {
    id: 'coupon-code',
    category: 'payment',
    q: 'How do I apply a coupon code?',
    a: 'Add your exam to the cart, enter the code shown in the promo bar at the top of the site into the coupon field, and select Apply. Your discount is reflected in the order summary straight away.',
  },
  {
    id: 'multi-exam-discount',
    category: 'payment',
    q: 'Do you offer discounts for multiple exams?',
    a: 'Yes. Seasonal promotions are always announced in the promo bar at the top of the site, and special discounts are available when you buy three or more products. Contact our sales team for a quote tailored to your order.',
    links: [{ label: 'Contact sales', to: '/contact' }],
  },

  // Website Security
  {
    id: 'website-security',
    category: 'security',
    q: 'How secure is your website, and is my card information safe?',
    a: 'Our store uses SSL 64-bit encryption and is monitored around the clock for consistency and security. Payment pages are protected end-to-end, so you can shop with complete confidence.',
  },
  {
    id: 'third-party-access',
    category: 'security',
    q: 'Can a third party access my personal information?',
    a: 'No. We never sell or share your personal information with third parties. All the information you share while buying an exam stays strictly with BrainDumpsStore.',
  },

  // Miscellaneous
  {
    id: 'found-a-mistake',
    category: 'misc',
    q: 'I found a mistake in a product. What should I do?',
    a: 'Please contact us with a screenshot of the error and the exam name. We will correct it as quickly as possible and provide you with the updated product.',
    links: [{ label: 'Report a problem', to: '/contact' }],
  },
  {
    id: 'how-to-get-discount',
    category: 'misc',
    q: 'How can I get a discount?',
    a: 'Watch the promo bar for seasonal sales, choose a Bundle for the best value on two formats, and contact our team when you are buying three or more products for a personalized multi-exam quote.',
  },
  {
    id: 'failed-exam-refund',
    category: 'misc',
    q: 'I used the product and failed my exam. How can I ask for a refund?',
    a: 'If you prepared with our material for at least 7 days and sat your exam within 30 days of purchase, you may be eligible for a refund or an exam swap. Email your official score report to sales@braindumpsstore.com and our team will guide you through the process.',
    links: [{ label: 'See the Guarantee & Refund Policy', to: '/guarantee' }],
  },
  {
    id: 'system-requirements',
    category: 'misc',
    q: 'What are the system requirements for your products?',
    a: 'PDF files open on almost any device with a PDF reader — Windows, macOS, Linux, iOS or Android. The Desktop Practice Test supports Windows and macOS. The Web-based Practice Test works in any modern browser on a desktop, tablet or phone.',
  },
  {
    id: 'mobile-tablet',
    category: 'misc',
    q: 'Can I study on my phone or tablet?',
    a: 'Yes. PDF files open on any phone or tablet, and the Web-based Practice Test needs only a modern browser. For the most comfortable practice-test experience we recommend a screen of 7 inches or more.',
  },
];

export const ABOUT_PILLARS = [
  {
    icon: 'award',
    title: 'Expert-authored content',
    text: 'Questions are written and reviewed by certified subject-matter experts who know each exam inside out.',
  },
  {
    icon: 'refresh',
    title: 'Always current',
    text: 'We monitor vendor syllabi and refresh question banks whenever an exam blueprint changes.',
  },
  {
    icon: 'users',
    title: 'Learner-first support',
    text: 'Real people, available 24/7, replying to product and order questions within 4 business hours.',
  },
  {
    icon: 'shield',
    title: 'Honest and transparent',
    text: 'Try every exam free before buying, with a clear guarantee and no hidden fine print.',
  },
];

export const ABOUT_PROCESS = [
  {
    step: '01',
    title: 'Analyze the official syllabus',
    text: 'Our team maps every exam objective and topic weight published by the vendor.',
  },
  {
    step: '02',
    title: 'Author & peer-review questions',
    text: 'Subject-matter experts write realistic questions with detailed explanations, then a second expert reviews every answer.',
  },
  {
    step: '03',
    title: 'Validate against the live exam',
    text: 'We compare coverage, difficulty and pacing with real exam feedback before publishing.',
  },
  {
    step: '04',
    title: 'Keep it fresh for 90 days',
    text: 'Every purchase includes 90 days of free updates, so your material stays in step with vendor changes.',
  },
];

export const ABOUT_FORMATS = [
  {
    id: 'pdf',
    icon: 'pdf',
    name: 'PDF Version',
    price: 59,
    tagline: 'Study anywhere',
    text: 'Portable question-and-answer file with explanations. Read it on mobile, tablet or desktop — no extra software needed.',
  },
  {
    id: 'desktop',
    icon: 'desktop',
    name: 'Desktop Practice Test',
    price: 75,
    tagline: 'Simulate exam day',
    text: 'Timed and untimed practice with performance graphs, weak-area insights and unlimited attempts.',
  },
  {
    id: 'web',
    icon: 'web',
    name: 'Web-based Practice Test',
    price: 69,
    tagline: 'Nothing to install',
    text: 'A modern exam simulator that runs in any browser on Windows, macOS, Linux, iOS and Android.',
  },
  {
    id: 'bundle',
    icon: 'package',
    name: 'Bundle',
    price: 99,
    tagline: 'PDF + Desktop together',
    text: 'PDF Version + Desktop Practice Test together, so you can study on the go and rehearse under real exam timing.',
  },
];

export const GUARANTEE_STEPS = [
  {
    icon: 'study',
    title: 'Prepare and sit your exam',
    text: 'Study with your BrainDumpsStore material for at least 7 days, then take the real exam within 30 days of purchase.',
  },
  {
    icon: 'docs',
    title: 'Gather your documents',
    text: 'Have your enrollment slip, official score report, order number, full name and payment method ready.',
  },
  {
    icon: 'mail',
    title: 'Email our refunds team',
    text: `Send everything to ${SUPPORT_CONTACTS.sales} with the subject “Refund Claim – Order #”. We will confirm receipt and review your claim.`,
  },
  {
    icon: 'refund',
    title: 'Receive your refund',
    text: 'Approved claims are refunded in full within 7 business days, or you can choose to swap to another exam of your choice.',
  },
];

export const GUARANTEE_REQUIREMENTS = [
  'You prepared with our material and spent at least 7 days studying it.',
  'You sat the real exam and did not skip it for personal reasons.',
  'You used the current, up-to-date version of the material.',
  'You purchased the product directly from us within the last 30 days.',
];

export const GUARANTEE_EXCLUSIONS = [
  'Claims made more than 30 days after the purchase date.',
  'Non-proctored online exams taken without a proctor.',
  'Retired exams, or outdated material that has since been updated.',
  'Adobe, Slack, IIBA, Outsystems, SAP, HP, IAPP, Oracle and SSCP exams.',
  'Products bought at a reduced price or received for free.',
  'Bundles and package purchases.',
  'Skipped exams or no-shows for personal reasons.',
];

export const GUARANTEE_DOCUMENTS = [
  'Exam enrollment slip or registration confirmation',
  'Official result or score report',
  'Your BrainDumpsStore order number',
  'Full name and payment method used',
];

export const DMCA_REQUIREMENTS = [
  {
    title: 'Identify the protected work',
    text: 'Describe the copyrighted work or other intellectual property you believe is being infringed.',
  },
  {
    title: 'Point us to the material',
    text: 'Give the exact location on the site — page URLs or screenshots help us find it quickly.',
  },
  {
    title: 'Share your contact details',
    text: 'Include your address, telephone number and email address so we can follow up.',
  },
  {
    title: 'State your good-faith belief',
    text: 'Confirm that you believe the use is not authorised by the copyright owner, its agent or the law.',
  },
  {
    title: 'Add a statement under penalty of perjury',
    text: 'Confirm that the information in your notice is accurate and that you own the rights or are authorised to act on the owner’s behalf.',
  },
  {
    title: 'Sign your notice',
    text: 'Add your physical or electronic signature to make the notice valid.',
  },
];

export const DMCA_STEPS = [
  {
    title: 'We review your notice',
    text: 'Our copyright agent checks that every required detail is included and may ask for anything missing.',
  },
  {
    title: 'We act on infringing material',
    text: 'Valid notices are handled expeditiously, usually by removing or disabling access to the reported material.',
  },
  {
    title: 'We notify the uploader',
    text: 'The person responsible is told what was removed, and may be given your email address so they can respond.',
  },
  {
    title: 'Repeat infringers lose access',
    text: 'Accounts that repeatedly upload infringing content are terminated.',
  },
];

export const CONTACT_TOPICS = [
  { value: 'general', label: 'General question' },
  { value: 'product', label: 'Product or exam question' },
  { value: 'order', label: 'Payment or order issue' },
  { value: 'technical', label: 'Technical / download help' },
  { value: 'refund', label: 'Refund or guarantee claim' },
  { value: 'dmca', label: 'DMCA / copyright notice' },
];
