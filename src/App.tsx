import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDownRight, ArrowUpRight, BadgeIndianRupee, Bell, CalendarDays, Check,
  ClipboardList, CreditCard, Download, FileText, HeartPulse, LayoutDashboard,
  LogOut, Menu, Package, Plus, Printer, Search, ShieldCheck, Stethoscope, Trash2, Users, X,
  Pencil, Wallet, TrendingUp,
} from "lucide-react";

type Patient = {
  id: number; patientId: string; name: string; age: number; gender: "male" | "female" | "other";
  phone: string; address: string; history: string; visitDate: string;
};
type Medicine = {
  id: number; name: string; company: string; quantity: number; purchasePrice: number;
  sellingPrice: number; expiryDate: string;
};
type BillItem = { medicineName: string; quantity: number; unitPrice: number; lineTotal: number };
type Bill = {
  id: number; billNo: string; patientId: number; patientName: string; subtotal: number;
  discount: number; total: number; billDate: string; items: BillItem[];
};
type Expense = { id: number; category: string; amount: number; note: string; expenseDate: string };
type Visit = { id: number; patientId: number; visitDate: string; notes: string };
type ClinicData = { patients: Patient[]; visits: Visit[]; medicines: Medicine[]; bills: Bill[]; expenses: Expense[] };
type Page = "dashboard" | "patients" | "medicines" | "billing" | "income" | "reports";
type Modal = { type: "patient" | "medicine" | "expense" | "bill" | "visit"; record?: Patient | Medicine; patient?: Patient };
type Lang = "hi" | "en";

const words: Record<Lang, Record<string, string>> = {
  hi: {
    dashboard: "डैशबोर्ड", patients: "मरीज", medicines: "दवाइयाँ", billing: "बिलिंग",
    income: "आय और खर्च", reports: "रिपोर्ट", search: "खोजें", addPatient: "नया मरीज",
    addMedicine: "दवा जोड़ें", newBill: "नया बिल", addExpense: "खर्च जोड़ें", totalPatients: "कुल मरीज",
    todayPatients: "आज के मरीज", todayIncome: "आज की कमाई", monthIncome: "महीने की कमाई",
    monthExpenses: "महीने का खर्च", monthProfit: "महीने का मुनाफा", overview: "क्लिनिक का सारांश",
    welcome: "नमस्ते, आपका क्लिनिक आज कैसा चल रहा है?", recentPatients: "हाल के मरीज",
    lowStock: "कम स्टॉक वाली दवाइयाँ", patientName: "मरीज का नाम", age: "उम्र", gender: "लिंग",
    male: "पुरुष", female: "महिला", other: "अन्य", mobile: "मोबाइल नंबर", address: "पता",
    visitDate: "विज़िट की तारीख", history: "मरीज का इतिहास", patientId: "मरीज आईडी",
    actions: "विकल्प", edit: "बदलें", delete: "हटाएँ", view: "देखें", save: "सहेजें",
    cancel: "रद्द करें", company: "कंपनी", quantity: "मात्रा", purchasePrice: "खरीद मूल्य",
    sellingPrice: "बिक्री मूल्य", expiryDate: "समाप्ति तारीख", stock: "स्टॉक", status: "स्थिति",
    available: "उपलब्ध", low: "कम स्टॉक", medicineName: "दवा का नाम", patient: "मरीज",
    selectPatient: "मरीज चुनें", selectMedicine: "दवा चुनें", price: "कीमत", subtotal: "उप-योग",
    discount: "छूट", total: "कुल राशि", finalAmount: "अंतिम राशि", print: "बिल प्रिंट करें",
    billNo: "बिल नंबर", date: "तारीख", category: "श्रेणी", amount: "राशि", note: "विवरण",
    rent: "किराया", electricity: "बिजली बिल", medicinePurchase: "दवा खरीद",     otherExpense: "अन्य खर्च",
    profit: "मुनाफा", daily: "आज", monthly: "यह महीना", incomeTitle: "आय और खर्च का विवरण",
    recentBills: "हाल के बिल", expensesTitle: "खर्च", dailyPatients: "दैनिक मरीज रिपोर्ट",
    monthlyPatients: "मासिक मरीज रिपोर्ट", dailyIncome: "दैनिक आय रिपोर्ट",
    monthlyIncome: "मासिक आय रिपोर्ट", stockReport: "दवा स्टॉक रिपोर्ट",
    expenseReport: "खर्च रिपोर्ट", profitReport: "लाभ-हानि रिपोर्ट",         exportExcel: "Excel डाउनलोड",
    exportPdf: "PDF डाउनलोड", dateFilter: "रिपोर्ट की तारीख", today: "आज", thisWeek: "पिछले 7 दिन",
    thisMonth: "यह महीना", noData: "अभी कोई रिकॉर्ड नहीं है", signIn: "साइन इन करें",
    email: "ईमेल", password: "पासवर्ड", signInTitle: "अपने क्लिनिक में साइन इन करें",
    secure: "आपका डेटा सुरक्षित और निजी रहता है", signOut: "लॉग आउट", language: "हिंदी",
    clinic: "उम्मीद क्लिनिक", clinicSubtitle: "क्लिनिक प्रबंधन", hello: "नमस्ते",
    add: "जोड़ें", details: "मरीज की जानकारी", previousVisits: "पिछली विज़िट और बिल",
    noVisits: "इस मरीज के कोई पुराने बिल नहीं हैं", billSuccess: "बिल सफलतापूर्वक बन गया",
    saveSuccess: "जानकारी सहेज दी गई", deleteConfirm: "क्या आप इस रिकॉर्ड को हटाना चाहते हैं?",
    loginError: "ईमेल या पासवर्ड गलत है।", retry: "कृपया फिर से कोशिश करें।",
    stockUpdated: "स्टॉक बिल के अनुसार अपडेट हो गया", last7: "पिछले 7 दिन", activity: "साप्ताहिक गतिविधि",
    newVisit: "नई विज़िट", visitNotes: "विज़िट नोट", expirySoon: "समाप्ति नज़दीक", noPatients: "कोई मरीज नहीं मिला",
    noMedicines: "कोई दवा नहीं मिली", noBills: "अभी कोई बिल नहीं है", noExpenses: "अभी कोई खर्च नहीं है",
    amountLabel: "रुपये", menu: "मेनू", addLine: "दवा जोड़ें", removeLine: "हटाएँ",
    required: "ज़रूरी", all: "सभी", patientHistoryHint: "पहले से मौजूद नोट (केवल प्रशासनिक)",
    stockHelp: "कम स्टॉक की सीमा: 10 पैक", items: "दवाइयाँ", printDate: "बनाने की तारीख",
    secureNote: "साइन इन से पहले स्थानीय टर्मिनल से व्यवस्थापक पासवर्ड सेट करें।", setupNote: "यह प्रशासनिक सॉफ्टवेयर है; यह निदान या उपचार सुझाव नहीं देता।",
    loading: "लोड हो रहा है…", reportTitle: "क्लिनिक रिपोर्ट", empty: "कोई डेटा उपलब्ध नहीं",
  },
  en: {
    dashboard: "Dashboard", patients: "Patients", medicines: "Medicines", billing: "Billing",
    income: "Income & expenses", reports: "Reports", search: "Search", addPatient: "New patient",
    addMedicine: "Add medicine", newBill: "New bill", addExpense: "Add expense", totalPatients: "Total patients",
    todayPatients: "Today's patients", todayIncome: "Today's income", monthIncome: "Monthly income",
    monthExpenses: "Monthly expenses", monthProfit: "Monthly profit", overview: "Clinic overview",
    welcome: "Hello, here's how your clinic is doing today.", recentPatients: "Recent patients",
    lowStock: "Low-stock medicines", patientName: "Patient name", age: "Age", gender: "Gender",
    male: "Male", female: "Female", other: "Other", mobile: "Mobile number", address: "Address",
    visitDate: "Visit date", history: "Patient history", patientId: "Patient ID",
    actions: "Actions", edit: "Edit", delete: "Delete", view: "View", save: "Save",
    cancel: "Cancel", company: "Company", quantity: "Quantity", purchasePrice: "Purchase price",
    sellingPrice: "Selling price", expiryDate: "Expiry date", stock: "Stock", status: "Status",
    available: "In stock", low: "Low stock", medicineName: "Medicine name", patient: "Patient",
    selectPatient: "Select a patient", selectMedicine: "Select a medicine", price: "Price", subtotal: "Subtotal",
    discount: "Discount", total: "Total", finalAmount: "Final amount", print: "Print bill",
    billNo: "Bill no.", date: "Date", category: "Category", amount: "Amount", note: "Note",
    rent: "Rent", electricity: "Electricity", medicinePurchase: "Medicine purchase", otherExpense: "Other expense",
    profit: "Profit", daily: "Today", monthly: "This month", incomeTitle: "Income and expense summary",
    recentBills: "Recent bills", expensesTitle: "Expenses", dailyPatients: "Daily patient report",
    monthlyPatients: "Monthly patient report", dailyIncome: "Daily income report",
    monthlyIncome: "Monthly income report", stockReport: "Medicine stock report",
    expenseReport: "Expense report", profitReport: "Profit & loss report",         exportExcel: "Export Excel",
    exportPdf: "Export PDF", dateFilter: "Report date", today: "Today", thisWeek: "Last 7 days",
    thisMonth: "This month", noData: "No records yet", signIn: "Sign in",
    email: "Email", password: "Password", signInTitle: "Sign in to your clinic",
    secure: "Your clinic data stays private and secure", signOut: "Sign out", language: "English",
    clinic: "Ummid Clinic", clinicSubtitle: "Clinic management", hello: "Hello",
    add: "Add", details: "Patient details", previousVisits: "Previous visits & bills",
    noVisits: "No previous bills for this patient", billSuccess: "Bill created successfully",
    saveSuccess: "Changes saved", deleteConfirm: "Are you sure you want to delete this record?",
    loginError: "Email or password is incorrect.", retry: "Please try again.",
    stockUpdated: "Stock was updated with the bill", last7: "Last 7 days", activity: "Weekly activity",
    newVisit: "New visit", visitNotes: "Visit notes", expirySoon: "Expiring soon", noPatients: "No patients found",
    noMedicines: "No medicines found", noBills: "No bills yet", noExpenses: "No expenses yet",
    amountLabel: "INR", menu: "Menu", addLine: "Add medicine", removeLine: "Remove",
    required: "Required", all: "All", patientHistoryHint: "Existing notes (administrative only)",
    stockHelp: "Low-stock threshold: 10 packs", items: "Medicines", printDate: "Created",
    secureNote: "Set the administrator password from the local terminal before signing in.", setupNote: "Administrative software only; it does not provide diagnoses or treatment advice.",
    loading: "Loading…", reportTitle: "Clinic report", empty: "No data available",
  },
};

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const today = () => dateKey(new Date());
const monthKey = (date: string) => date.slice(0, 7);
const money = (value: number, lang: Lang) => new Intl.NumberFormat(lang === "hi" ? "hi-IN" : "en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(value || 0);
const genderName = (gender: string, lang: Lang) => words[lang][gender] ?? gender;
function localizedError(error: unknown, lang: Lang, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (lang === "en") return error.message;
  const messages: Record<string, string> = {
    "Enter a valid email and password.": "सही ईमेल और पासवर्ड दर्ज करें।",
    "Email or password is incorrect.": "ईमेल या पासवर्ड गलत है।",
    "Please sign in again.": "कृपया फिर से साइन इन करें।",
    "Request origin not allowed.": "यह अनुरोध स्वीकार नहीं किया गया।",
    "Check patient details.": "मरीज की जानकारी जाँचें।",
    "Patient not found.": "मरीज का रिकॉर्ड नहीं मिला।",
    "This patient has billing history and cannot be deleted.": "इस मरीज के बिल मौजूद हैं, इसलिए रिकॉर्ड हटाया नहीं जा सकता।",
    "Check medicine details.": "दवा की जानकारी जाँचें।",
    "Medicine not found.": "दवा का रिकॉर्ड नहीं मिला।",
    "Check expense details.": "खर्च की जानकारी जाँचें।",
    "Expense not found.": "खर्च का रिकॉर्ड नहीं मिला।",
    "Check bill details.": "बिल की जानकारी जाँचें।",
    "Choose a patient registered at this clinic.": "इस क्लिनिक में पंजीकृत मरीज चुनें।",
    "Medicine not found or stock is insufficient.": "दवा उपलब्ध नहीं है या स्टॉक पर्याप्त नहीं है।",
    "Discount cannot exceed the bill subtotal.": "छूट बिल के उप-योग से अधिक नहीं हो सकती।",
    "Something went wrong. Please try again.": "कुछ गलत हुआ। कृपया फिर से कोशिश करें।",
  };
  return messages[error.message] ?? fallback;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? words.en.retry);
  return body as T;
}

function App() {
  const [lang, setLang] = useState<Lang>("hi");
  const [page, setPage] = useState<Page>("dashboard");
  const [user, setUser] = useState<{ email: string; role: string } | null>(null);
  const [data, setData] = useState<ClinicData>({ patients: [], visits: [], medicines: [], bills: [], expenses: [] });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [detail, setDetail] = useState<Patient | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [reportDate, setReportDate] = useState(today());
  const t = words[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const loadData = useCallback(async () => {
    const response = await request<ClinicData>("/api/data");
    setData(response);
  }, []);

  useEffect(() => {
    request<{ user: { email: string; role: string } | null }>("/api/session")
      .then(async (session) => {
        setUser(session.user);
        if (session.user) await loadData();
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [loadData]);

  const notify = (text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => setToast(null), 3600);
  };
  const onLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const session = await request<{ user: { email: string; role: string } }>("/api/login", {
        method: "POST", body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      setUser(session.user);
      await loadData();
    } catch (error) { notify(localizedError(error, lang, t.loginError), true); }
  };
  const logout = async () => {
    try {
      await request("/api/logout", { method: "POST", body: "{}" });
      setUser(null);
      setData({ patients: [], visits: [], medicines: [], bills: [], expenses: [] });
      setPage("dashboard");
    } catch { notify(t.retry, true); }
  };
  const remove = async (kind: "patients" | "medicines" | "expenses", id: number) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await request(`/api/data/${kind}/${id}`, { method: "DELETE" });
      await loadData();
      notify(t.saveSuccess);
    } catch (error) { notify(localizedError(error, lang, t.retry), true); }
  };
  const search = (value: string) => value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());

  if (loading) return <div className="loading-screen"><div className="spinner" />{t.loading}</div>;
  if (!user) return <Login lang={lang} setLang={setLang} onLogin={onLogin} toast={toast} />;

  const todayPatients = data.visits.filter((visit) => visit.visitDate === today()).length;
  const todayIncome = data.bills.filter((b) => b.billDate === today()).reduce((sum, b) => sum + b.total, 0);
  const thisMonthIncome = data.bills.filter((b) => monthKey(b.billDate) === monthKey(today())).reduce((sum, b) => sum + b.total, 0);
  const thisMonthExpenses = data.expenses.filter((e) => monthKey(e.expenseDate) === monthKey(today())).reduce((sum, e) => sum + e.amount, 0);
  const thisMonthProfit = thisMonthIncome - thisMonthExpenses;

  const nav: { key: Page; icon: typeof LayoutDashboard }[] = [
    { key: "dashboard", icon: LayoutDashboard }, { key: "patients", icon: Users },
    { key: "medicines", icon: Package }, { key: "billing", icon: CreditCard },
    { key: "income", icon: Wallet }, { key: "reports", icon: ClipboardList },
  ];
  const pageTitle = t[page];
  const actions: Partial<Record<Page, { label: string; type: Modal["type"] }>> = {
    patients: { label: t.addPatient, type: "patient" },
    medicines: { label: t.addMedicine, type: "medicine" },
    billing: { label: t.newBill, type: "bill" },
    income: { label: t.addExpense, type: "expense" },
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><HeartPulse size={22} strokeWidth={2.2} /></div>
          <div><strong>{t.clinic}</strong><span>{t.clinicSubtitle}</span></div>
          <button className="icon-btn sidebar-close" onClick={() => setMobileMenu(false)} aria-label={t.cancel}><X size={18} /></button>
        </div>
        <div className="nav-caption">{t.menu}</div>
        <nav className="nav-list" aria-label={t.menu}>
          {nav.map(({ key, icon: Icon }) => (
            <button key={key} className={`nav-item ${page === key ? "active" : ""}`} onClick={() => { setPage(key); setQuery(""); setMobileMenu(false); }}>
              <Icon size={19} /><span>{t[key]}</span>{key === "medicines" && data.medicines.some((m) => m.quantity <= 10) && <i className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card"><ShieldCheck size={18} /><span>{t.secure}</span></div>
          <button className="profile" onClick={logout}>
            <div className="avatar">{user.email.slice(0, 1).toUpperCase()}</div>
            <div className="profile-copy"><strong>{user.email}</strong><span>{t.signOut}</span></div>
            <LogOut size={17} className="profile-logout" />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu-btn" aria-label={t.menu} onClick={() => setMobileMenu(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>{t.clinic}</span><b>/</b><strong>{pageTitle}</strong></div>
          <div className="top-actions">
            <div className="today-pill"><CalendarDays size={15} />{new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium" }).format(new Date())}</div>
            <button className="language-toggle" onClick={() => setLang(lang === "hi" ? "en" : "hi")} aria-label="Switch language">
              <span className={lang === "hi" ? "language-active" : ""}>हिंदी</span><i /><span className={lang === "en" ? "language-active" : ""}>EN</span>
            </button>
            <div className="top-avatar" title={user.email}>{user.email.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div><p className="eyebrow">{t.clinic}</p><h1>{pageTitle}</h1></div>
            <div className="heading-actions">
              {page === "patients" || page === "medicines" ? (
                <label className="searchbox"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} /></label>
              ) : null}
              {actions[page] && <button className="primary-btn" onClick={() => setModal({ type: actions[page]!.type })}><Plus size={18} />{actions[page]!.label}</button>}
            </div>
          </div>

          {page === "dashboard" && <Dashboard
            data={data} lang={lang} t={t} totals={{ patientCount: data.patients.length, todayPatients, todayIncome, thisMonthIncome, thisMonthExpenses, thisMonthProfit }}
            onNavigate={setPage} onNewPatient={() => setModal({ type: "patient" })} onNewBill={() => setModal({ type: "bill" })}
            onViewPatient={setDetail} onViewMedicine={() => setPage("medicines")}
          />}
          {page === "patients" && <PatientsPage
            patients={data.patients.filter((p) => [p.name, p.patientId, p.phone].some(search))}
            bills={data.bills} visits={data.visits} t={t} lang={lang}
            onEdit={(p) => setModal({ type: "patient", record: p })} onDelete={(id) => remove("patients", id)} onView={setDetail}
          />}
          {page === "medicines" && <MedicinesPage
            medicines={data.medicines.filter((m) => [m.name, m.company].some(search))}
            t={t} lang={lang} onEdit={(m) => setModal({ type: "medicine", record: m })} onDelete={(id) => remove("medicines", id)}
          />}
          {page === "billing" && <BillingPage bills={data.bills} t={t} lang={lang} onNew={() => setModal({ type: "bill" })} />}
          {page === "income" && <IncomePage
            bills={data.bills} expenses={data.expenses} t={t} lang={lang}
            onAdd={() => setModal({ type: "expense" })} onDelete={(id) => remove("expenses", id)}
          />}
          {page === "reports" && <ReportsPage data={data} t={t} lang={lang} reportDate={reportDate} setReportDate={setReportDate} />}
          <footer className="app-footer"><span>{t.setupNote}</span><span>Ummid Clinic Manager · {new Date().getFullYear()}</span></footer>
        </div>
      </main>
      {mobileMenu && <button className="scrim" onClick={() => setMobileMenu(false)} aria-label={t.cancel} />}
      {modal && <ModalDialog modal={modal} data={data} t={t} lang={lang} onClose={() => setModal(null)} onSaved={async (message) => { setModal(null); await loadData(); notify(message); }} onError={(error) => notify(error, true)} />}
      {detail && <PatientDetail patient={detail} bills={data.bills.filter((b) => b.patientId === detail.id)} visits={data.visits.filter((visit) => visit.patientId === detail.id)} t={t} lang={lang} onClose={() => setDetail(null)} onAddVisit={() => { setModal({ type: "visit", patient: detail }); setDetail(null); }} />}
      {toast && <div className={`toast ${toast.error ? "toast-error" : ""}`} role="status">{toast.error ? <Bell size={17} /> : <Check size={17} />}{toast.text}</div>}
    </div>
  );
}

function Login({ lang, setLang, onLogin, toast }: {
  lang: Lang; setLang: (lang: Lang) => void; onLogin: (event: FormEvent<HTMLFormElement>) => void;
  toast: { text: string; error?: boolean } | null;
}) {
  const t = words[lang];
  return <div className="login-page">
    <div className="login-decoration decoration-one" /><div className="login-decoration decoration-two" />
    <div className="login-layout">
      <div className="login-intro">
        <div className="brand login-brand"><div className="brand-mark"><HeartPulse size={22} /></div><div><strong>{t.clinic}</strong><span>{t.clinicSubtitle}</span></div></div>
        <div className="intro-copy"><span className="intro-chip"><Stethoscope size={15} /> {lang === "hi" ? "आसान क्लिनिक प्रबंधन" : "Clinic care, made simple"}</span>
          <h1>{lang === "hi" ? "देखभाल पर ध्यान दें।\nबाकी हम संभालेंगे।" : "Focus on care.\nWe'll handle the rest."}</h1>
          <p>{lang === "hi" ? "मरीजों, दवाइयों, बिल और क्लिनिक के रोज़मर्रा के काम को एक ही जगह संभालें।" : "Manage patients, inventory, billing and daily clinic operations in one calm, simple workspace."}</p>
        </div>
        <div className="login-assurance"><ShieldCheck size={18} /><span>{t.secure}</span><span className="assurance-separator">·</span><span>{t.setupNote}</span></div>
      </div>
      <div className="login-card">
        <div className="login-card-head"><div className="login-icon"><Activity size={21} /></div>
          <button className="language-toggle" onClick={() => setLang(lang === "hi" ? "en" : "hi")}><span className={lang === "hi" ? "language-active" : ""}>हिंदी</span><i /><span className={lang === "en" ? "language-active" : ""}>EN</span></button>
        </div>
        <h2>{t.signInTitle}</h2><p className="login-subtitle">{t.secure}</p>
        <form className="login-form" onSubmit={onLogin}>
          <label>{t.email}<input name="email" type="email" autoComplete="username" placeholder="admin@clinic.com" required maxLength={254} /></label>
          <label>{t.password}<input name="password" type="password" autoComplete="current-password" placeholder="••••••••••••" required maxLength={200} /></label>
          {toast?.error && <div className="inline-error">{toast.text}</div>}
          <button className="primary-btn login-submit" type="submit">{t.signIn}<ArrowUpRight size={17} /></button>
        </form>
        <div className="login-note"><ShieldCheck size={15} /><span>{t.secureNote}</span></div>
      </div>
    </div>
    <div className="login-bottom">Ummid Clinic Manager <span>·</span> {lang === "hi" ? "सरल, सुरक्षित, सुलभ" : "Simple, secure, accessible"}</div>
  </div>;
}

function Dashboard({ data, lang, t, totals, onNavigate, onNewPatient, onNewBill, onViewPatient, onViewMedicine }: {
  data: ClinicData; lang: Lang; t: Record<string, string>;
  totals: { patientCount: number; todayPatients: number; todayIncome: number; thisMonthIncome: number; thisMonthExpenses: number; thisMonthProfit: number };
  onNavigate: (page: Page) => void; onNewPatient: () => void; onNewBill: () => void;
  onViewPatient: (patient: Patient) => void; onViewMedicine: () => void;
}) {
  const cards = [
    { label: t.totalPatients, value: totals.patientCount.toLocaleString(lang === "hi" ? "hi-IN" : "en-IN"), icon: Users, tone: "blue", note: t.all },
    { label: t.todayPatients, value: totals.todayPatients.toLocaleString(lang === "hi" ? "hi-IN" : "en-IN"), icon: Activity, tone: "mint", note: t.today },
    { label: t.todayIncome, value: money(totals.todayIncome, lang), icon: BadgeIndianRupee, tone: "lilac", note: t.daily },
    { label: t.monthIncome, value: money(totals.thisMonthIncome, lang), icon: TrendingUp, tone: "blue", note: t.monthly },
    { label: t.monthExpenses, value: money(totals.thisMonthExpenses, lang), icon: ArrowDownRight, tone: "peach", note: t.monthly },
    { label: t.monthProfit, value: money(totals.thisMonthProfit, lang), icon: Wallet, tone: "mint", note: t.monthly },
  ];
  const days = Array.from({ length: 7 }, (_, index) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - index));
    const key = dateKey(d);
    const count = data.visits.filter((visit) => visit.visitDate === key).length;
    return { label: new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "short" }).format(d), count, key };
  });
  const maxCount = Math.max(1, ...days.map((d) => d.count));
  const recent = [...data.patients].sort((a, b) => b.visitDate.localeCompare(a.visitDate) || b.id - a.id).slice(0, 5);
  const low = data.medicines.filter((m) => m.quantity <= 10).slice(0, 4);
  return <div className="dashboard-stack">
    <div className="welcome-strip">
      <div><div className="welcome-label"><span className="live-dot" />{t.welcome}</div><h2>{t.overview}<span className="welcome-wave">✳</span></h2>
        <p>{lang === "hi" ? "हर दिन की ज़रूरी जानकारी, एक नज़र में।" : "Your clinic's key numbers, at a glance."}</p></div>
      <div className="welcome-actions"><button className="secondary-btn" onClick={onNewPatient}><Plus size={17} />{t.addPatient}</button><button className="primary-btn" onClick={onNewBill}><CreditCard size={17} />{t.newBill}</button></div>
      <div className="welcome-orb orb-a" /><div className="welcome-orb orb-b" />
    </div>
    <div className="stats-grid">{cards.map(({ label, value, icon: Icon, tone, note }) =>
      <article className="stat-card" key={label}><div className={`stat-icon ${tone}`}><Icon size={19} /></div><span className="stat-note">{note}</span><p>{label}</p><strong>{value}</strong></article>)}</div>
    <div className="dashboard-panels">
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h3>{t.activity}</h3><p>{t.last7}</p></div><span className="panel-icon"><CalendarDays size={17} /></span></div>
        <div className="chart-area"><div className="chart-y-labels"><span>{maxCount}</span><span>{Math.ceil(maxCount / 2)}</span><span>0</span></div>
          <div className="bar-chart">{days.map((day) => <div className="bar-column" key={day.key}><div className="bar-slot"><span className="bar-value" style={{ height: `${Math.max(4, (day.count / maxCount) * 100)}%` }} title={`${day.count}`} /></div><span className="bar-label">{day.label}</span></div>)}</div>
        </div>
        <div className="chart-footer"><span><i className="legend-dot" />{t.patients}</span><span>{days.reduce((sum, d) => sum + d.count, 0)} {t.newVisit}</span></div>
      </section>
      <section className="panel quick-panel">
        <div className="panel-heading"><div><h3>{lang === "hi" ? "त्वरित काम" : "Quick actions"}</h3><p>{lang === "hi" ? "रोज़ के काम आसान करें" : "Get everyday tasks done"}</p></div><span className="panel-icon"><Activity size={17} /></span></div>
        <div className="quick-list">
          <button onClick={onNewPatient}><span className="quick-icon qi-blue"><Users size={18} /></span><span><strong>{t.addPatient}</strong><small>{lang === "hi" ? "रजिस्टर में मरीज जोड़ें" : "Add a patient to your register"}</small></span><ArrowUpRight size={16} /></button>
          <button onClick={() => onNavigate("medicines")}><span className="quick-icon qi-mint"><Package size={18} /></span><span><strong>{t.addMedicine}</strong><small>{lang === "hi" ? "इन्वेंटरी और स्टॉक देखें" : "Review inventory and stock"}</small></span><ArrowUpRight size={16} /></button>
          <button onClick={onNewBill}><span className="quick-icon qi-lilac"><CreditCard size={18} /></span><span><strong>{t.newBill}</strong><small>{lang === "hi" ? "बिल तैयार और प्रिंट करें" : "Create and print a bill"}</small></span><ArrowUpRight size={16} /></button>
        </div>
      </section>
    </div>
    <div className="dashboard-panels lower-panels">
      <section className="panel table-panel">
        <div className="panel-heading"><div><h3>{t.recentPatients}</h3><p>{lang === "hi" ? "नए रजिस्टर किए गए मरीज" : "Recently registered patients"}</p></div><button className="text-action" onClick={() => onNavigate("patients")}>{t.all}<ArrowUpRight size={15} /></button></div>
        {recent.length ? <div className="mini-patient-list">{recent.map((p) => <button key={p.id} className="mini-patient" onClick={() => onViewPatient(p)}>
          <span className={`patient-avatar avatar-${p.gender}`}>{p.name.slice(0, 1)}</span><span className="mini-patient-name"><strong>{p.name}</strong><small>{p.patientId} · {p.phone}</small></span><span className="mini-date">{p.visitDate}</span><ArrowUpRight size={15} />
        </button>)}</div> : <EmptyState text={t.noData} />}
      </section>
      <section className="panel lowstock-panel">
        <div className="panel-heading"><div><h3>{t.lowStock}</h3><p>{t.stockHelp}</p></div><span className="stock-warning-icon"><Bell size={17} /></span></div>
        {low.length ? <div className="stock-list">{low.map((m) => <button key={m.id} className="stock-row" onClick={onViewMedicine}><span className="medicine-symbol"><Package size={16} /></span><span className="stock-name"><strong>{m.name}</strong><small>{m.company}</small></span><span className={`stock-count ${m.quantity === 0 ? "out-of-stock" : ""}`}>{m.quantity}<small>{t.items}</small></span></button>)}</div> : <div className="all-stock-ok"><span><Check size={18} /></span>{lang === "hi" ? "सभी दवाइयाँ पर्याप्त स्टॉक में हैं" : "All medicines are well stocked"}</div>}
      </section>
    </div>
  </div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state"><span><FileText size={20} /></span><p>{text}</p></div>;
}

function PatientsPage({ patients, bills, visits, t, lang, onEdit, onDelete, onView }: {
  patients: Patient[]; bills: Bill[]; visits: Visit[]; t: Record<string, string>; lang: Lang;
  onEdit: (p: Patient) => void; onDelete: (id: number) => void; onView: (p: Patient) => void;
}) {
  return <section className="panel data-panel"><div className="table-responsive"><table>
    <thead><tr><th>{t.patientName}</th><th>{t.patientId}</th><th>{t.age} / {t.gender}</th><th>{t.mobile}</th><th>{t.visitDate}</th><th>{t.previousVisits}</th><th>{t.actions}</th></tr></thead>
    <tbody>{patients.map((p) => <tr key={p.id}>
      <td><button className="table-person" onClick={() => onView(p)}><span className={`patient-avatar avatar-${p.gender}`}>{p.name.slice(0, 1)}</span><span><strong>{p.name}</strong><small>{p.address || "—"}</small></span></button></td>
      <td><span className="id-chip">{p.patientId}</span></td><td>{p.age} · {genderName(p.gender, lang)}</td><td>{p.phone}</td><td>{p.visitDate}</td>
      <td><button className="visit-count" onClick={() => onView(p)}>{visits.filter((visit) => visit.patientId === p.id).length} {lang === "hi" ? "विज़िट" : "visits"} · {bills.filter((b) => b.patientId === p.id).length} {lang === "hi" ? "बिल" : "bills"}</button></td>
      <td><div className="row-actions"><button title={t.view} onClick={() => onView(p)}><FileText size={16} /></button><button title={t.edit} onClick={() => onEdit(p)}><Pencil size={15} /></button><button title={t.delete} onClick={() => onDelete(p.id)}><Trash2 size={15} /></button></div></td>
    </tr>)}</tbody>
  </table>{patients.length === 0 && <EmptyState text={t.noPatients} />}</div></section>;
}

function MedicinesPage({ medicines, t, lang, onEdit, onDelete }: {
  medicines: Medicine[]; t: Record<string, string>; lang: Lang;
  onEdit: (m: Medicine) => void; onDelete: (id: number) => void;
}) {
  return <section className="panel data-panel"><div className="table-responsive"><table>
    <thead><tr><th>{t.medicineName}</th><th>{t.company}</th><th>{t.quantity}</th><th>{t.purchasePrice}</th><th>{t.sellingPrice}</th><th>{t.expiryDate}</th><th>{t.status}</th><th>{t.actions}</th></tr></thead>
    <tbody>{medicines.map((m) => <tr key={m.id}>
      <td><span className="medicine-cell"><span className="medicine-symbol"><Package size={16} /></span><strong>{m.name}</strong></span></td>
      <td>{m.company || "—"}</td><td><strong className={m.quantity <= 10 ? "warning-text" : ""}>{m.quantity}</strong> {lang === "hi" ? "पैक" : "packs"}</td>
      <td>{money(m.purchasePrice, lang)}</td><td>{money(m.sellingPrice, lang)}</td><td>{m.expiryDate}</td>
      <td><span className={`status-pill ${m.quantity <= 10 ? "status-low" : "status-ok"}`}><i />{m.quantity <= 10 ? t.low : t.available}</span></td>
      <td><div className="row-actions"><button title={t.edit} onClick={() => onEdit(m)}><Pencil size={15} /></button><button title={t.delete} onClick={() => onDelete(m.id)}><Trash2 size={15} /></button></div></td>
    </tr>)}</tbody>
  </table>{medicines.length === 0 && <EmptyState text={t.noMedicines} />}</div></section>;
}

function BillActions({ bill, t, lang }: { bill: Bill; t: Record<string, string>; lang: Lang }) {
  return <button className="print-btn" onClick={() => printBill(bill, t, lang)}><Printer size={15} />{t.print}</button>;
}
function printBill(bill: Bill, t: Record<string, string>, lang: Lang) {
  const win = window.open("", "_blank", "width=760,height=760");
  if (!win) return;
  const rows = bill.items.map((item) => `<tr><td>${escapeHtml(item.medicineName)}</td><td>${item.quantity}</td><td>${money(item.unitPrice, lang)}</td><td>${money(item.lineTotal, lang)}</td></tr>`).join("");
  win.document.write(`<html lang="${lang}"><head><title>${t.billNo} ${bill.billNo}</title><style>
    body{font:15px Arial,sans-serif;color:#14243a;margin:44px}header{display:flex;justify-content:space-between;border-bottom:2px solid #dfe9f3;padding-bottom:18px}
    h1{font-size:24px;color:#1768c4}table{width:100%;border-collapse:collapse;margin:28px 0}th,td{text-align:left;padding:12px;border-bottom:1px solid #e6edf4}
    .total{text-align:right;font-size:17px;line-height:2}.muted{color:#73839a}.note{margin-top:48px;color:#73839a;font-size:12px}
  </style></head><body><header><div><h1>${t.clinic}</h1><p class="muted">${t.clinicSubtitle}</p></div><div><strong>${t.billNo}: ${bill.billNo}</strong><p>${t.date}: ${bill.billDate}</p></div></header>
  <p>${t.patient}: <strong>${escapeHtml(bill.patientName)}</strong></p><table><thead><tr><th>${t.medicineName}</th><th>${t.quantity}</th><th>${t.price}</th><th>${t.total}</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="total">${t.subtotal}: ${money(bill.subtotal, lang)}<br>${t.discount}: ${money(bill.discount, lang)}<br><strong>${t.finalAmount}: ${money(bill.total, lang)}</strong></div>
  <p class="note">${t.setupNote}</p><script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}
function xmlEscape(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);
}

function BillingPage({ bills, t, lang, onNew }: { bills: Bill[]; t: Record<string, string>; lang: Lang; onNew: () => void }) {
  return <div className="billing-stack">
    <section className="billing-banner"><div className="billing-banner-icon"><CreditCard size={22} /></div><div><h2>{lang === "hi" ? "साफ़ और आसान बिलिंग" : "Clear, simple billing"}</h2><p>{lang === "hi" ? "मरीज की दवाइयों का बिल बनाएँ और प्रिंट करें।" : "Create and print an itemized medicine bill for your patient."}</p></div><button className="primary-btn" onClick={onNew}><Plus size={18} />{t.newBill}</button></section>
    <section className="panel data-panel"><div className="panel-heading standalone-heading"><div><h3>{t.recentBills}</h3><p>{bills.length} {lang === "hi" ? "कुल बिल" : "total bills"}</p></div></div>
      <div className="table-responsive"><table><thead><tr><th>{t.billNo}</th><th>{t.patient}</th><th>{t.date}</th><th>{t.items}</th><th>{t.discount}</th><th>{t.finalAmount}</th><th>{t.actions}</th></tr></thead><tbody>
        {bills.map((bill) => <tr key={bill.id}><td><span className="id-chip">{bill.billNo}</span></td><td><strong>{bill.patientName}</strong></td><td>{bill.billDate}</td><td>{bill.items.length} {t.items}</td><td>{money(bill.discount, lang)}</td><td><strong>{money(bill.total, lang)}</strong></td><td><BillActions bill={bill} t={t} lang={lang} /></td></tr>)}
      </tbody></table>{bills.length === 0 && <EmptyState text={t.noBills} />}</div>
    </section>
  </div>;
}

function IncomePage({ bills, expenses, t, lang, onAdd, onDelete }: {
  bills: Bill[]; expenses: Expense[]; t: Record<string, string>; lang: Lang; onAdd: () => void; onDelete: (id: number) => void;
}) {
  const income = bills.reduce((sum, b) => sum + b.total, 0);
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const monthIncome = bills.filter((b) => monthKey(b.billDate) === monthKey(today())).reduce((sum, b) => sum + b.total, 0);
  const monthSpent = expenses.filter((e) => monthKey(e.expenseDate) === monthKey(today())).reduce((sum, e) => sum + e.amount, 0);
  return <div className="income-stack">
    <div className="income-summary-grid">
      <SummaryCard icon={<ArrowUpRight size={18} />} label={t.monthIncome} value={money(monthIncome, lang)} tone="mint" />
      <SummaryCard icon={<ArrowDownRight size={18} />} label={t.monthExpenses} value={money(monthSpent, lang)} tone="peach" />
      <SummaryCard icon={<TrendingUp size={18} />} label={t.monthProfit} value={money(monthIncome - monthSpent, lang)} tone={monthIncome - monthSpent >= 0 ? "blue" : "peach"} />
      <SummaryCard icon={<Wallet size={18} />} label={lang === "hi" ? "कुल आय / खर्च" : "All-time income / expenses"} value={`${money(income, lang)} / ${money(spent, lang)}`} tone="lilac" />
    </div>
    <section className="panel data-panel"><div className="panel-heading standalone-heading"><div><h3>{t.expensesTitle}</h3><p>{lang === "hi" ? "क्लिनिक के खर्च का रिकॉर्ड" : "Keep track of clinic operating costs"}</p></div><button className="secondary-btn" onClick={onAdd}><Plus size={17} />{t.addExpense}</button></div>
      <div className="table-responsive"><table><thead><tr><th>{t.category}</th><th>{t.date}</th><th>{t.note}</th><th>{t.amount}</th><th>{t.actions}</th></tr></thead><tbody>
        {expenses.map((e) => <tr key={e.id}><td><span className="category-chip">{categoryLabel(e.category, lang)}</span></td><td>{e.expenseDate}</td><td>{e.note || "—"}</td><td><strong>{money(e.amount, lang)}</strong></td><td><div className="row-actions"><button title={t.delete} onClick={() => onDelete(e.id)}><Trash2 size={15} /></button></div></td></tr>)}
      </tbody></table>{expenses.length === 0 && <EmptyState text={t.noExpenses} />}</div>
    </section>
    <section className="formula-note"><span className="formula-icon"><TrendingUp size={17} /></span><span><strong>{t.profit} = {t.monthIncome} − {t.monthExpenses}</strong><small>{lang === "hi" ? "मुनाफा स्वचालित रूप से बिल की आय में से दर्ज खर्च घटाकर निकाला जाता है।" : "Profit is calculated automatically: billed income minus recorded expenses."}</small></span></section>
  </div>;
}
function SummaryCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return <article className="summary-card"><span className={`summary-icon ${tone}`}>{icon}</span><span>{label}</span><strong>{value}</strong></article>;
}
function categoryLabel(category: string, lang: Lang) {
  const map: Record<string, string> = { Rent: words[lang].rent, Electricity: words[lang].electricity, "Medicine purchase": words[lang].medicinePurchase, Other: words[lang].otherExpense };
  return map[category] ?? category;
}

function ReportsPage({ data, t, lang, reportDate, setReportDate }: {
  data: ClinicData; t: Record<string, string>; lang: Lang; reportDate: string; setReportDate: (date: string) => void;
}) {
  const reportCards: { title: string; rows: Record<string, string | number>[] }[] = [
    { title: t.dailyPatients, rows: data.visits.filter((visit) => visit.visitDate === reportDate).flatMap((visit) => {
      const patient = data.patients.find((record) => record.id === visit.patientId);
      return patient ? [{ [t.patientId]: patient.patientId, [t.patientName]: patient.name, [t.age]: patient.age, [t.mobile]: patient.phone, [t.visitDate]: visit.visitDate }] : [];
    }) },
    { title: t.monthlyPatients, rows: data.visits.filter((visit) => monthKey(visit.visitDate) === monthKey(reportDate)).flatMap((visit) => {
      const patient = data.patients.find((record) => record.id === visit.patientId);
      return patient ? [{ [t.patientId]: patient.patientId, [t.patientName]: patient.name, [t.age]: patient.age, [t.mobile]: patient.phone, [t.visitDate]: visit.visitDate }] : [];
    }) },
    { title: t.dailyIncome, rows: data.bills.filter((b) => b.billDate === reportDate).map((b) => ({ [t.billNo]: b.billNo, [t.patient]: b.patientName, [t.date]: b.billDate, [t.finalAmount]: b.total })) },
    { title: t.monthlyIncome, rows: data.bills.filter((b) => monthKey(b.billDate) === monthKey(reportDate)).map((b) => ({ [t.billNo]: b.billNo, [t.patient]: b.patientName, [t.date]: b.billDate, [t.finalAmount]: b.total })) },
    { title: t.stockReport, rows: data.medicines.map((m) => ({ [t.medicineName]: m.name, [t.company]: m.company, [t.quantity]: m.quantity, [t.sellingPrice]: m.sellingPrice, [t.expiryDate]: m.expiryDate })) },
    { title: t.expenseReport, rows: data.expenses.filter((e) => monthKey(e.expenseDate) === monthKey(reportDate)).map((e) => ({ [t.category]: categoryLabel(e.category, lang), [t.date]: e.expenseDate, [t.note]: e.note, [t.amount]: e.amount })) },
    { title: t.profitReport, rows: [{
      [t.monthIncome]: data.bills.filter((b) => monthKey(b.billDate) === monthKey(reportDate)).reduce((sum, b) => sum + b.total, 0),
      [t.monthExpenses]: data.expenses.filter((e) => monthKey(e.expenseDate) === monthKey(reportDate)).reduce((sum, e) => sum + e.amount, 0),
      [t.monthProfit]: data.bills.filter((b) => monthKey(b.billDate) === monthKey(reportDate)).reduce((sum, b) => sum + b.total, 0) - data.expenses.filter((e) => monthKey(e.expenseDate) === monthKey(reportDate)).reduce((sum, e) => sum + e.amount, 0),
    }] },
  ];
  const exportExcel = async (report: typeof reportCards[number]) => {
    const headers = report.rows.length ? Object.keys(report.rows[0]) : [t.empty];
    const cell = (value: string | number, header = false) => {
      const type = typeof value === "number" ? "Number" : "String";
      return `<ss:Cell${header ? ' ss:StyleID="header"' : ""}><ss:Data ss:Type="${type}">${xmlEscape(String(value))}</ss:Data></ss:Cell>`;
    };
    const rows = [
      `<ss:Row>${headers.map((header) => cell(header, true)).join("")}</ss:Row>`,
      ...report.rows.map((row) => `<ss:Row>${headers.map((header) => cell(row[header] ?? "")).join("")}</ss:Row>`),
    ].join("");
    const sheetName = report.title.replace(/[\[\]:*?/\\]/g, " ").slice(0, 31) || "Report";
    const workbook = `<?xml version="1.0" encoding="UTF-8"?>
      <?mso-application progid="Excel.Sheet"?>
      <ss:Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
      <ss:Styles><ss:Style ss:ID="header"><ss:Font ss:Bold="1" ss:Color="#245B91"/></ss:Style></ss:Styles>
      <ss:Worksheet ss:Name="${xmlEscape(sheetName)}"><ss:Table>${rows}</ss:Table></ss:Worksheet></ss:Workbook>`;
    const url = URL.createObjectURL(new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report.title.replaceAll(" ", "-")}-${reportDate}.xls`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportPdf = (report: typeof reportCards[number]) => {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    const headers = report.rows.length ? Object.keys(report.rows[0]) : [];
    const table = headers.length
      ? `<table><thead><tr>${headers.map((head) => `<th>${escapeHtml(head)}</th>`).join("")}</tr></thead><tbody>${report.rows.map((row) => `<tr>${headers.map((head) => `<td>${escapeHtml(String(row[head] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : `<p class="empty">${escapeHtml(t.empty)}</p>`;
    win.document.write(`<html lang="${lang}"><head><meta charset="utf-8"><title>${escapeHtml(report.title)}</title><style>
      body{font:14px "Noto Sans Devanagari","Segoe UI",sans-serif;color:#20354e;margin:32px}
      h1{font-size:22px;color:#2368b6;margin:0 0 7px}p{color:#71839a;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:22px}th,td{text-align:left;padding:9px;border:1px solid #e2e9f1;font-size:11px}
      th{background:#f2f7fc;color:#49627f}.empty{padding:30px;border:1px solid #e2e9f1}
      @media print{body{margin:12mm}tr{break-inside:avoid}thead{display:table-header-group}}
      </style></head><body><h1>${escapeHtml(t.clinic)} · ${escapeHtml(report.title)}</h1><p>${escapeHtml(t.dateFilter)}: ${reportDate}</p>${table}
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };
  return <div className="reports-stack">
    <section className="report-filter panel"><div><span className="panel-icon"><CalendarDays size={17} /></span><span><strong>{t.dateFilter}</strong><small>{lang === "hi" ? "मरीज और आय रिपोर्ट के लिए" : "For patient and income reports"}</small></span></div>
      <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} /></section>
    <div className="reports-grid">{reportCards.map((report, index) => <article className="report-card panel" key={report.title}>
      <div className="report-card-head"><span className={`report-icon report-${index}`}><FileText size={18} /></span><div><h3>{report.title}</h3><p>{report.rows.length} {lang === "hi" ? "रिकॉर्ड" : "records"}</p></div></div>
      {report.rows.length ? <div className="report-preview">{Object.entries(report.rows[0]).slice(0, 3).map(([key, value]) => <div key={key}><span>{key}</span><strong>{value}</strong></div>)}</div> : <div className="report-empty">{t.empty}</div>}
      <div className="report-actions"><button onClick={() => exportExcel(report)}><Download size={15} />{t.exportExcel}</button><button onClick={() => exportPdf(report)}><FileText size={15} />{t.exportPdf}</button></div>
    </article>)}</div>
  </div>;
}

function PatientDetail({ patient, bills, visits, t, lang, onClose, onAddVisit }: {
  patient: Patient; bills: Bill[]; visits: Visit[]; t: Record<string, string>; lang: Lang; onClose: () => void; onAddVisit: () => void;
}) {
  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="modal-card detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <div className="modal-header"><div><span className="modal-kicker">{patient.patientId}</span><h2 id="detail-title">{patient.name}</h2></div><button className="icon-btn" onClick={onClose}><X size={19} /></button></div>
      <div className="detail-grid"><DetailField label={t.age} value={`${patient.age}`} /><DetailField label={t.gender} value={genderName(patient.gender, lang)} />
        <DetailField label={t.mobile} value={patient.phone} /><DetailField label={t.visitDate} value={patient.visitDate} /><DetailField label={t.address} value={patient.address || "—"} wide />
        <DetailField label={t.history} value={patient.history || "—"} wide /></div>
      <div className="detail-subhead-row"><h3 className="detail-subhead">{t.previousVisits}</h3><button className="text-action" onClick={onAddVisit}><Plus size={14} />{t.newVisit}</button></div>
      {visits.length ? <div className="previous-bills">{visits.map((visit) => {
        const bill = bills.find((record) => record.billDate === visit.visitDate);
        return <div key={visit.id}><span className="visit-date-mark">{visit.visitDate}</span><span>{visit.notes || "—"}</span>{bill && <strong>{money(bill.total, lang)}</strong>}</div>;
      })}</div> : <p className="empty-visits">{t.noVisits}</p>}
      {bills.length > 0 && <><h3 className="detail-subhead">{t.recentBills}</h3><div className="previous-bills">{bills.map((bill) => <div key={bill.id}><span className="id-chip">{bill.billNo}</span><span>{bill.billDate}</span><strong>{money(bill.total, lang)}</strong></div>)}</div></>}
      <div className="modal-footer"><button className="secondary-btn" onClick={onClose}>{t.cancel}</button></div>
    </section>
  </div>;
}
function DetailField({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return <div className={`detail-field ${wide ? "detail-wide" : ""}`}><span>{label}</span><strong>{value}</strong></div>;
}

function ModalDialog({ modal, data, t, lang, onClose, onSaved, onError }: {
  modal: Modal; data: ClinicData; t: Record<string, string>; lang: Lang;
  onClose: () => void; onSaved: (message: string) => Promise<void>; onError: (message: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [lines, setLines] = useState<{ medicineId: string; quantity: number }[]>([{ medicineId: "", quantity: 1 }]);
  const [billDiscount, setBillDiscount] = useState(0);
  const isEdit = Boolean(modal.record);
  const record = modal.record;
  const title = modal.type === "patient" ? (isEdit ? t.edit : t.addPatient)
    : modal.type === "medicine" ? (isEdit ? t.edit : t.addMedicine)
      : modal.type === "expense" ? t.addExpense : modal.type === "visit" ? t.newVisit : t.newBill;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = Object.fromEntries(form.entries());
    setSubmitting(true);
    try {
      let endpoint = "/api/data";
      let method = "POST";
      let payload: Record<string, unknown> = {};
      if (modal.type === "patient") {
        endpoint += `/patients${isEdit ? `/${(record as Patient).id}` : ""}`;
        method = isEdit ? "PUT" : "POST";
        payload = { name: value.name, age: Number(value.age), gender: value.gender, phone: value.phone, address: value.address, history: value.history, visitDate: value.visitDate };
      } else if (modal.type === "medicine") {
        endpoint += `/medicines${isEdit ? `/${(record as Medicine).id}` : ""}`;
        method = isEdit ? "PUT" : "POST";
        payload = { name: value.name, company: value.company, quantity: Number(value.quantity), purchasePrice: Number(value.purchasePrice), sellingPrice: Number(value.sellingPrice), expiryDate: value.expiryDate };
      } else if (modal.type === "expense") {
        endpoint += "/expenses";
        payload = { category: value.category, amount: Number(value.amount), note: value.note, expenseDate: value.expenseDate };
      } else if (modal.type === "visit") {
        endpoint += `/patients/${modal.patient?.id}/visits`;
        payload = { visitDate: value.visitDate, notes: value.notes };
      } else {
        endpoint += "/bills";
        payload = {
          patientId: Number(value.patientId), discount: Number(value.discount || 0), billDate: value.billDate,
          items: lines.filter((line) => line.medicineId).map((line) => ({ medicineId: Number(line.medicineId), quantity: Number(line.quantity) })),
        };
      }
      await request(endpoint, { method, body: JSON.stringify(payload) });
      await onSaved(modal.type === "bill" ? t.billSuccess : t.saveSuccess);
    } catch (error) { onError(localizedError(error, lang, t.retry)); }
    finally { setSubmitting(false); }
  };
  const calculatedSubtotal = lines.reduce((sum, line) => {
    const medicine = data.medicines.find((m) => m.id === Number(line.medicineId));
    return sum + (medicine?.sellingPrice ?? 0) * line.quantity;
  }, 0);

  return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className={`modal-card ${modal.type === "bill" ? "bill-modal" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-header"><div><span className="modal-kicker">{t.clinic}</span><h2 id="modal-title">{title}</h2></div><button type="button" className="icon-btn" onClick={onClose} aria-label={t.cancel}><X size={19} /></button></div>
      <form onSubmit={submit}>
        {modal.type === "patient" && <div className="form-grid">
          <Field label={t.patientName} name="name" required defaultValue={(record as Patient | undefined)?.name} />
          <Field label={t.age} name="age" type="number" min="0" max="125" required defaultValue={(record as Patient | undefined)?.age} />
          <label className="form-field"><span>{t.gender}<i>*</i></span><select name="gender" required defaultValue={(record as Patient | undefined)?.gender ?? "female"}><option value="female">{t.female}</option><option value="male">{t.male}</option><option value="other">{t.other}</option></select></label>
          <Field label={t.mobile} name="phone" type="tel" minLength={7} maxLength={20} required defaultValue={(record as Patient | undefined)?.phone} />
          <Field label={t.visitDate} name="visitDate" type="date" required defaultValue={(record as Patient | undefined)?.visitDate ?? today()} />
          <Field label={t.address} name="address" defaultValue={(record as Patient | undefined)?.address} />
          <label className="form-field field-wide"><span>{t.history}</span><textarea name="history" rows={3} maxLength={2000} placeholder={t.patientHistoryHint} defaultValue={(record as Patient | undefined)?.history} /></label>
        </div>}
        {modal.type === "medicine" && <div className="form-grid">
          <Field label={t.medicineName} name="name" required defaultValue={(record as Medicine | undefined)?.name} />
          <Field label={t.company} name="company" defaultValue={(record as Medicine | undefined)?.company} />
          <Field label={t.quantity} name="quantity" type="number" min="0" required defaultValue={(record as Medicine | undefined)?.quantity ?? 0} />
          <Field label={t.purchasePrice} name="purchasePrice" type="number" min="0" step="0.01" required defaultValue={(record as Medicine | undefined)?.purchasePrice ?? 0} />
          <Field label={t.sellingPrice} name="sellingPrice" type="number" min="0" step="0.01" required defaultValue={(record as Medicine | undefined)?.sellingPrice ?? 0} />
          <Field label={t.expiryDate} name="expiryDate" type="date" required defaultValue={(record as Medicine | undefined)?.expiryDate} />
        </div>}
        {modal.type === "expense" && <div className="form-grid">
          <label className="form-field"><span>{t.category}<i>*</i></span><select name="category" defaultValue="Rent" required>
            <option value="Rent">{t.rent}</option><option value="Electricity">{t.electricity}</option><option value="Medicine purchase">{t.medicinePurchase}</option><option value="Other">{t.otherExpense}</option>
          </select></label>
          <Field label={t.amount} name="amount" type="number" min="0.01" step="0.01" required />
          <Field label={t.date} name="expenseDate" type="date" required defaultValue={today()} />
          <Field label={t.note} name="note" maxLength={500} />
        </div>}
        {modal.type === "visit" && <div className="form-grid">
          <div className="visit-patient-banner"><span className="patient-avatar avatar-female">{modal.patient?.name.slice(0, 1)}</span><span><small>{t.patient}</small><strong>{modal.patient?.name}</strong></span></div>
          <Field label={t.visitDate} name="visitDate" type="date" required defaultValue={today()} />
          <label className="form-field field-wide"><span>{t.visitNotes}</span><textarea name="notes" rows={3} maxLength={1000} placeholder={t.patientHistoryHint} /></label>
        </div>}
        {modal.type === "bill" && <div className="bill-form">
          <div className="form-grid"><label className="form-field"><span>{t.patient}<i>*</i></span><select name="patientId" required defaultValue=""><option value="" disabled>{t.selectPatient}</option>{data.patients.map((p) => <option value={p.id} key={p.id}>{p.name} · {p.patientId}</option>)}</select></label>
            <Field label={t.date} name="billDate" type="date" required defaultValue={today()} /></div>
          <div className="bill-items-heading"><span>{t.items}</span><span>{t.quantity}</span><span>{t.price}</span><span>{t.total}</span></div>
          {lines.map((line, index) => {
            const medicine = data.medicines.find((m) => m.id === Number(line.medicineId));
            const updateLine = (key: "medicineId" | "quantity", value: string | number) => setLines((current) => current.map((item, i) => i === index ? { ...item, [key]: value } : item));
            return <div className="bill-line" key={index}><select aria-label={t.selectMedicine} value={line.medicineId} onChange={(e) => updateLine("medicineId", e.target.value)} required>
              <option value="" disabled>{t.selectMedicine}</option>{data.medicines.filter((m) => m.quantity > 0).map((m) => <option key={m.id} value={m.id}>{m.name} · {m.quantity} {lang === "hi" ? "पैक शेष" : "in stock"}</option>)}</select>
              <input aria-label={t.quantity} type="number" min="1" max={medicine?.quantity ?? 100000} value={line.quantity} onChange={(e) => updateLine("quantity", Number(e.target.value))} required />
              <span>{money(medicine?.sellingPrice ?? 0, lang)}</span><strong>{money((medicine?.sellingPrice ?? 0) * line.quantity, lang)}</strong>
              {lines.length > 1 && <button className="line-remove" type="button" title={t.removeLine} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}><X size={15} /></button>}
            </div>;
          })}
          <button className="add-line" type="button" onClick={() => setLines((current) => [...current, { medicineId: "", quantity: 1 }])}><Plus size={15} />{t.addLine}</button>
          <div className="bill-totals"><div><span>{t.subtotal}</span><strong>{money(calculatedSubtotal, lang)}</strong></div>
            <label>{t.discount}<input name="discount" type="number" min="0" step="0.01" value={billDiscount} max={calculatedSubtotal} onChange={(e) => setBillDiscount(Number(e.target.value))} /></label>
            <div className="bill-final"><span>{t.finalAmount}</span><strong>{money(Math.max(0, calculatedSubtotal - billDiscount), lang)}</strong></div></div>
          {data.patients.length === 0 && <p className="form-warning">{lang === "hi" ? "बिल बनाने से पहले मरीज जोड़ें।" : "Add a patient before creating a bill."}</p>}
          {data.medicines.every((m) => m.quantity === 0) && <p className="form-warning">{lang === "hi" ? "बिल बनाने से पहले स्टॉक जोड़ें।" : "Add medicine stock before creating a bill."}</p>}
        </div>}
        <div className="modal-footer"><button type="button" className="secondary-btn" onClick={onClose}>{t.cancel}</button><button className="primary-btn" type="submit" disabled={submitting || (modal.type === "bill" && (!data.patients.length || data.medicines.every((m) => m.quantity === 0)))}>{submitting ? t.loading : t.save}<Check size={16} /></button></div>
      </form>
    </section>
  </div>;
}
function Field({ label, name, type = "text", required, defaultValue, min, max, minLength, maxLength, step }: {
  label: string; name: string; type?: string; required?: boolean; defaultValue?: string | number;
  min?: string; max?: string; minLength?: number; maxLength?: number; step?: string;
}) {
  return <label className="form-field"><span>{label}{required && <i>*</i>}</span><input name={name} type={type} required={required} defaultValue={defaultValue} min={min} max={max} minLength={minLength} maxLength={maxLength} step={step} /></label>;
}

export default App;
