export type Lang = "en" | "km";

export const LANG_COOKIE = "lang";

export const en = {
  appTitle: "Clinic CMS",
  appSubtitle: "Aesthetic Clinic Management",
  // Nav
  navDashboard: "Dashboard",
  navAppointments: "Appointments",
  navInvoices: "Invoices",
  navStaff: "Staff",
  navServices: "Services",
  navInventory: "Inventory",
  navReports: "Reports",
  navSettings: "Settings",
  signOut: "Sign out",
  // Login
  loginTitle: "Staff Sign In",
  loginSubtitle: "Sign in to manage patients, appointments, and billing.",
  emailLabel: "Email address",
  passwordLabel: "Password",
  signInButton: "Sign in",
  signingIn: "Signing in...",
  invalidCredentials: "Invalid email or password.",
  // Dashboard
  welcomeBack: "Welcome back",
  dashboardOverview: "Clinic overview for today and upcoming schedule.",
  totalPatients: "Total Patients",
  upcomingAppointments: "Upcoming Appointments",
  outstandingBalance: "Outstanding Balance",
  lowStockItems: "Low Stock Alerts",
  patientsAndBalances: "Patients & Balances",
  upcomingSchedule: "Upcoming Appointments",
  patientCode: "Code",
  patientName: "Patient",
  phone: "Phone",
  skinType: "Skin Type",
  balance: "Balance",
  service: "Service",
  practitioner: "Practitioner",
  dateTime: "Date & Time",
  status: "Status",
  room: "Room",
  noAppointments: "No upcoming appointments.",
  noPatients: "No patients found.",
  // Common / ComingSoon
  comingSoonTitle: "Module in Progress",
  comingSoonDesc: "This section is scaffolded and ready for full workflow integration.",
  recordsCount: "Total records",
  searchPlaceholder: "Search...",
  amount: "Amount",
  actions: "Actions",
  active: "Active",
  inactive: "Inactive",
  lowStock: "Low Stock",
  inStock: "In Stock",
  // Statuses
  statusConfirmed: "Confirmed",
  statusPending: "Pending",
  statusCompleted: "Completed",
  statusCancelled: "Cancelled",
  statusPaid: "Paid",
  statusPartial: "Partial",
  statusUnpaid: "Unpaid",
  // Settings
  languagePreference: "Display Language",
  languageHelp: "Choose English or Khmer across the clinic portal.",
  accountDetails: "Signed-in Account",
  roleLabel: "Role",
} as const;

export type Dictionary = { [K in keyof typeof en]: string };

export const km: Dictionary = {
  appTitle: "Clinic CMS",
  appSubtitle: "ប្រព័ន្ធគ្រប់គ្រងគ្លីនិកកែសម្ផស្ស",
  // Nav
  navDashboard: "ផ្ទាំងគ្រប់គ្រង",
  navAppointments: "ការណាត់ជួប",
  navInvoices: "វិក្កយបត្រ",
  navStaff: "បុគ្គលិក",
  navServices: "សេវាកម្ម",
  navInventory: "ស្តុកទំនិញ",
  navReports: "របាយការណ៍",
  navSettings: "ការកំណត់",
  signOut: "ចាកចេញ",
  // Login
  loginTitle: "ចូលប្រព័ន្ធបុគ្គលិក",
  loginSubtitle: "សូមចូលប្រព័ន្ធដើម្បីគ្រប់គ្រងអ្នកជំងឺ ការណាត់ជួប និងវិក្កយបត្រ។",
  emailLabel: "អ៊ីមែល",
  passwordLabel: "ពាក្យសម្ងាត់",
  signInButton: "ចូលប្រព័ន្ធ",
  signingIn: "កំពុងចូល...",
  invalidCredentials: "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។",
  // Dashboard
  welcomeBack: "សូមស្វាគមន៍ការត្រឡប់មកវិញ",
  dashboardOverview: "ទិដ្ឋភាពទូទៅនៃគ្លីនិកសម្រាប់ថ្ងៃនេះ និងកាលវិភាគខាងមុខ។",
  totalPatients: "អ្នកជំងឺសរុប",
  upcomingAppointments: "ការណាត់ជួបខាងមុខ",
  outstandingBalance: "សមតុល្យមិនទាន់បង់",
  lowStockItems: "ទំនិញជិតអស់ស្តុក",
  patientsAndBalances: "អ្នកជំងឺ និងសមតុល្យ",
  upcomingSchedule: "ការណាត់ជួបខាងមុខ",
  patientCode: "លេខកូដ",
  patientName: "អ្នកជំងឺ",
  phone: "ទូរស័ព្ទ",
  skinType: "ប្រភេទស្បែក",
  balance: "សមតុល្យ",
  service: "សេវាកម្ម",
  practitioner: "វេជ្ជបណ្ឌិត / អ្នកជំនាញ",
  dateTime: "កាលបរិច្ឆេទ និងម៉ោង",
  status: "ស្ថានភាព",
  room: "បន្ទប់",
  noAppointments: "មិនមានការណាត់ជួបខាងមុខទេ។",
  noPatients: "មិនមានទិន្នន័យអ្នកជំងឺទេ។",
  // Common / ComingSoon
  comingSoonTitle: "ផ្នែកនេះកំពុងអភិវឌ្ឍ",
  comingSoonDesc: "ផ្នែកនេះត្រូវបានរៀបចំរួចរាល់សម្រាប់ការបន្ថែមមុខងារពេញលេញ។",
  recordsCount: "ចំនួនទិន្នន័យសរុប",
  searchPlaceholder: "ស្វែងរក...",
  amount: "ចំនួនទឹកប្រាក់",
  actions: "សកម្មភាព",
  active: "សកម្ម",
  inactive: "អសកម្ម",
  lowStock: "ស្តុកទាប",
  inStock: "មានក្នុងស្តុក",
  // Statuses
  statusConfirmed: "បានបញ្ជាក់",
  statusPending: "រង់ចាំ",
  statusCompleted: "បានបញ្ចប់",
  statusCancelled: "បានបោះបង់",
  statusPaid: "បានបង់",
  statusPartial: "បង់ខ្លះ",
  statusUnpaid: "មិនទាន់បង់",
  // Settings
  languagePreference: "ភាសាបង្ហាញ",
  languageHelp: "ជ្រើសរើសភាសាអង់គ្លេស ឬភាសាខ្មែរសម្រាប់ប្រព័ន្ធគ្លីនិក។",
  accountDetails: "គណនីកំពុងប្រើប្រាស់",
  roleLabel: "តួនាទី",
};

export function normalizeLang(value?: string | null): Lang {
  return value === "km" ? "km" : "en";
}

export function getDictionary(lang: Lang): Dictionary {
  return lang === "km" ? km : en;
}
