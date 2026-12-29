import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Paperclip,
  Phone,
  Search,
  X,
} from 'lucide-react';
import {
  BUDGET_RANGES,
  BUSINESS_TYPES,
  INDIAN_STATES,
  MACHINE_CATEGORIES,
  type Machine,
  type MachineCategory,
  type PublicCompanySettings,
} from '../types/models';
import {
  buildWhatsAppUrl,
  formatINR,
  generateInquiryRef,
  isValidHttpsUrl,
} from '../lib/format';
import { submitPublicInquiry } from '../lib/firestoreService';
import { MachineImage } from './MachineImage';

interface PublicSiteProps {
  company: PublicCompanySettings;
  machines: Machine[];
  loadingMachines: boolean;
  isSignedInAdmin: boolean;
  onOpenAdmin: () => void;
  onOpenDemo: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface SubmittedReceipt {
  refNo: string;
  customerName: string;
  companyName: string;
  machineName: string;
  phone: string;
  city: string;
  state: string;
}

export function PublicSite({
  company,
  machines,
  loadingMachines,
  isSignedInAdmin,
  onOpenAdmin,
  onOpenDemo,
  onNotify,
}: PublicSiteProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'All' | MachineCategory>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);

  // Inquiry Form State
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Gujarat');
  const [gstNumber, setGstNumber] = useState('');
  const [machineId, setMachineId] = useState(machines[0]?.id || '');
  const [machineName, setMachineName] = useState(
    machines[0] ? `${machines[0].name} (${machines[0].modelCode})` : 'Custom Bed Size / Requirement'
  );
  const [quantity, setQuantity] = useState(1);
  const [budgetRange, setBudgetRange] = useState(BUDGET_RANGES[1]);
  const [requirementDetails, setRequirementDetails] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);

  const activeMachines = useMemo(
    () => machines.filter((m) => m.isActive),
    [machines]
  );

  useEffect(() => {
    if (!machineId && activeMachines.length > 0 && machineName === 'Custom Bed Size / Requirement') {
      setMachineId(activeMachines[0].id);
      setMachineName(`${activeMachines[0].name} (${activeMachines[0].modelCode})`);
    }
  }, [activeMachines, machineId, machineName]);

  const filteredMachines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeMachines.filter((m) => {
      const catOk = categoryFilter === 'All' || m.category === categoryFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.modelCode.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.shortDescription.toLowerCase().includes(q)
      );
    });
  }, [activeMachines, categoryFilter, searchTerm]);

  function handleSelectMachineForQuote(m: Machine) {
    setMachineId(m.id);
    setMachineName(`${m.name} (${m.modelCode})`);
    setSelectedMachine(null);
    setReceipt(null);
    const el = document.getElementById('inquiry');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  function handleLocalFilePick(file: File | undefined) {
    if (!file) return;
    setAttachmentName(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    onNotify(
      'info',
      'To keep this app 100% free (no paid Firebase Storage), paste a free Google Drive/Dropbox link below if you want the team to download the file.'
    );
  }

  async function handleInquirySubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (companyName.trim().length < 2) {
      setFormError('Please enter your Company, Business, or Store name.');
      return;
    }
    if (!/^[0-9+\-\s()]{8,20}$/.test(phone.trim())) {
      setFormError('Please enter a valid 10-digit mobile or phone number.');
      return;
    }
    if (city.trim().length < 2) {
      setFormError('Please enter your city.');
      return;
    }
    if (attachmentUrl.trim() && !isValidHttpsUrl(attachmentUrl.trim())) {
      setFormError('Attachment link must start with https:// (e.g., Google Drive or Dropbox link).');
      return;
    }

    const chosenMachineName = machineName.trim() || 'Custom CNC Router Inquiry';
    const refNo = generateInquiryRef();

    setSubmitting(true);
    try {
      await submitPublicInquiry({
        refNo,
        customerName: customerName.trim(),
        companyName: companyName.trim(),
        businessType,
        phone: phone.trim(),
        email: email.trim() || undefined,
        city: city.trim(),
        state: stateName,
        gstNumber: gstNumber.trim() || undefined,
        machineId: machineId || undefined,
        machineName: chosenMachineName,
        estimatedQuantity: Math.max(1, Number(quantity) || 1),
        budgetRange,
        requirementDetails: requirementDetails.trim() || `Interested in ${chosenMachineName}.`,
        attachmentName: attachmentName.trim() || undefined,
        attachmentUrl: attachmentUrl.trim() || undefined,
      });

      setReceipt({
        refNo,
        customerName: customerName.trim(),
        companyName: companyName.trim(),
        machineName: chosenMachineName,
        phone: phone.trim(),
        city: city.trim(),
        state: stateName,
      });
      onNotify('success', `Inquiry ${refNo} submitted successfully.`);

      setCustomerName('');
      setCompanyName('');
      setPhone('');
      setEmail('');
      setCity('');
      setGstNumber('');
      setQuantity(1);
      setRequirementDetails('');
      setAttachmentName('');
      setAttachmentUrl('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit inquiry. Please try again.';
      setFormError(msg.length > 180 ? 'Submission failed. Please verify your entries and try again.' : msg);
      onNotify('error', 'Could not save inquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const companyWaNumber = company.whatsappNumber || company.phonePrimary;
  const companyDialHref = `tel:${company.phonePrimary.replace(/[^0-9+]/g, '')}`;
  const headerWaHref = buildWhatsAppUrl(
    companyWaNumber,
    `Hello ${company.companyName}, I would like information and quotation for a CNC router machine.`
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Header Bar with Direct Quick-Dial & WhatsApp Actions */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-[var(--font-display)]"
          >
            {company.companyName}
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#machines" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Machines
            </a>
            <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#inquiry" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Inquiry
            </a>
            <a href="#contact" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={companyDialHref}
              aria-label={`Call ${company.phonePrimary}`}
              title={`Call ${company.phonePrimary}`}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Phone className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span className="hidden sm:inline tabular-nums">{company.phonePrimary}</span>
            </a>
            <a
              href={headerWaHref}
              target="_blank"
              rel="noreferrer"
              aria-label="Chat on WhatsApp"
              title="Chat on WhatsApp"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSignedInAdmin ? 'Admin Console' : 'Admin Login'}
            </button>
            <button
              type="button"
              aria-label="Toggle menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-2 text-sm font-medium text-slate-700">
            <a href="#machines" onClick={() => setMobileMenuOpen(false)} className="py-2">Machines</a>
            <a href="#capabilities" onClick={() => setMobileMenuOpen(false)} className="py-2">Capabilities</a>
            <a href="#inquiry" onClick={() => setMobileMenuOpen(false)} className="py-2">Request Inquiry</a>
            <a href="#contact" onClick={() => setMobileMenuOpen(false)} className="py-2">Contact</a>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <a
                href={companyDialHref}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <Phone className="w-3.5 h-3.5 text-[#0284C7]" />
                Call Now
              </a>
              <a
                href={headerWaHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="relative bg-slate-950 text-white overflow-hidden">
          <img
            src="/src/assets/images/hero_cnc_factory_1798544985745.jpg"
            alt="Kedar Mechatronics CNC Router Manufacturing Facility, Ahmedabad"
            referrerPolicy="no-referrer"
            className="w-full h-[460px] sm:h-[520px] lg:h-[560px] object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/30" />
          <div className="absolute inset-0 flex items-center">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
              <div className="max-w-2xl">
                <p className="text-xs sm:text-sm font-medium text-sky-300 tracking-wide mb-3">
                  Ahmedabad, Gujarat · GSTIN {company.gstNumber}
                </p>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] mb-4">
                  Industrial Wood &amp; Stone CNC Router Machines
                </h1>
                <p className="text-base sm:text-lg text-slate-200 leading-relaxed mb-7 max-w-xl">
                  Precision-engineered single head, double head, 4th-axis rotary pillar, and temple
                  carving CNC routers manufactured in Ahmedabad with pan-India installation and
                  ArtCAM operator training.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href="#inquiry"
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0284C7] rounded-lg hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    Request Quotation
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#machines"
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white border border-white/30 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Catalogue
                  </a>
                  <button
                    type="button"
                    onClick={onOpenDemo}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-sky-200 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Admin Demo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Specifications Strip */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <div className="text-xs text-slate-500 mb-1">Manufacturing Base</div>
              <div className="text-base sm:text-lg font-semibold text-slate-900">Odhav, Ahmedabad</div>
              <div className="text-xs text-slate-500 mt-0.5">Factory demos &amp; exports</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Working Bed Range</div>
              <div className="text-base sm:text-lg font-semibold text-slate-900 tabular-nums">4×8 ft to 10×15 ft</div>
              <div className="text-xs text-slate-500 mt-0.5">Standard &amp; custom sizes</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Motion Components</div>
              <div className="text-base sm:text-lg font-semibold text-slate-900">Hiwin &amp; Servo Drives</div>
              <div className="text-xs text-slate-500 mt-0.5">Helical rack &amp; ball screw Z</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Customer Support</div>
              <div className="text-base sm:text-lg font-semibold text-slate-900">ArtCAM Training</div>
              <div className="text-xs text-slate-500 mt-0.5">On-site setup &amp; spare parts</div>
            </div>
          </div>
        </section>

        {/* CNC Machine Catalogue */}
        <section id="machines" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-[#0284C7] mb-2">Machine Catalogue</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                CNC Routers &amp; Carving Systems
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
                Indicative ex-works starting prices exclusive of GST and freight. Select any machine
                to inspect full technical specifications or request a customized GST quotation.
              </p>
            </div>
            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search model or spec..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
              />
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
            {(['All', ...MACHINE_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {loadingMachines ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 bg-slate-200 rounded w-1/3" />
                    <div className="h-5 bg-slate-200 rounded w-3/4" />
                    <div className="h-4 bg-slate-100 rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredMachines.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-slate-700 font-medium mb-1">No machines match your filter</p>
              <p className="text-sm text-slate-500 mb-4">Clear search or switch category to view all CNC models.</p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setSearchTerm('');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMachines.map((m) => (
                <article
                  key={m.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMachine(m)}
                    className="aspect-[4/3] w-full overflow-hidden bg-slate-100 block cursor-pointer text-left"
                  >
                    <MachineImage
                      imageKey={m.imageKey}
                      imageUrl={m.imageUrl}
                      alt={`${m.name} (${m.modelCode})`}
                      className="w-full h-full hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 mb-1.5">
                      <span className="font-mono text-slate-700">{m.modelCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.category}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 leading-snug mb-2">
                      {m.name}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-2 mb-4 leading-relaxed">
                      {m.shortDescription}
                    </p>
                    <div className="text-xs text-slate-600 space-y-1.5 pt-3 border-t border-slate-100 mb-5">
                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">Bed Size</span>
                        <span className="font-medium text-slate-900 text-right">{m.workingArea}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">Spindle</span>
                        <span className="font-medium text-slate-900 text-right truncate max-w-[180px]">{m.spindlePower}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">HSN / GST</span>
                        <span className="font-mono text-slate-900 tabular-nums">{m.hsnCode} · {m.gstRate}%</span>
                      </div>
                    </div>

                    <div className="mt-auto flex items-end justify-between gap-3 pt-3 border-t border-slate-100">
                      <div>
                        <div className="text-[11px] text-slate-500">Indicative ex-works</div>
                        <div className="text-lg font-bold text-slate-900 tabular-nums font-[var(--font-mono)]">
                          {formatINR(m.basePrice)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedMachine(m)}
                          className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Specs
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectMachineForQuote(m)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Get Quote
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Capabilities Section */}
        <section id="capabilities" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-medium text-[#0284C7] mb-2">Engineering Capabilities</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Built for Continuous Industrial Production
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="md:col-span-2 border border-slate-200 rounded-xl p-6 sm:p-8 bg-[#F8FAFC] flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    01. Woodworking, Door Carving &amp; Jali Production
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                    Single-head KM-1325, extended KM-1530, and twin-spindle KDH-1825 routers machine
                    teak wood main doors, MDF decorative jalis, modular kitchen shutters, PVC,
                    acrylic, and ACP sheets with repeatable accuracy and smooth finish.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600">
                  <span>18,000–24,000 RPM spindles</span>
                  <span>·</span>
                  <span>Vacuum or T-slot beds</span>
                  <span>·</span>
                  <span>Standard G-Code &amp; ArtCAM ready</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  02. Marble, Granite &amp; Stone Engraving
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Heavy-gauge steel frames with stainless water baths and integrated mist cooling
                  handle marble reliefs, sandstone murals, and granite slab engraving without thermal
                  distortion.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  03. Temple Pillar &amp; 4th-Axis Statue Turning
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Rotary lathe attachments and tall Z-axis clearances carve cylindrical temple
                  pillars, stone balusters, columns, and 3D heritage architecture in marble and
                  sandstone.
                </p>
              </div>

              <div className="md:col-span-2 border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  04. Custom Bed Sizes, Spares &amp; Operator Onboarding
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  From custom 10×15 ft gantries to carbide cutters, diamond stone bits, dust
                  collectors, and hands-on ArtCAM training at our Ahmedabad workshop or client
                  factory — every machine ships with full commissioning support.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Customer Inquiry Form */}
        <section id="inquiry" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#0284C7] mb-2">Direct Factory Inquiry</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-4">
                Request an Official GST Quotation
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-8">
                Share your business type, material, and preferred CNC machine model. Your inquiry is
                stored securely in our private admin database so our sales team can prepare a formal
                GST quotation PDF quickly.
              </p>

              <div className="space-y-4 text-sm text-slate-700 border-t border-slate-200 pt-6">
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-900">Sales &amp; Technical Desk</div>
                    <div className="tabular-nums text-slate-600">
                      {company.phonePrimary}
                      {company.phoneSecondary ? ` · ${company.phoneSecondary}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-900">Official Email</div>
                    <div className="text-slate-600">{company.email}</div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-medium text-slate-900">Factory &amp; Office</div>
                    <div className="text-slate-600">
                      {company.addressLine1}, {company.city} - {company.pincode}, {company.state}
                    </div>
                  </div>
                </div>
                <div className="pt-2">
                  <a
                    href={buildWhatsAppUrl(
                      companyWaNumber,
                      `Hello ${company.companyName}, I would like information and quotation for a CNC router machine.`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp (Free)
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              {receipt ? (
                <div className="text-center py-6">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">
                    Inquiry Received Successfully
                  </h3>
                  <p className="text-sm text-slate-600 max-w-md mx-auto mb-4">
                    Thank you, <span className="font-semibold text-slate-900">{receipt.customerName}</span> ({receipt.companyName}).
                    Our team has saved your inquiry for <span className="font-semibold text-slate-900">{receipt.machineName}</span>.
                  </p>
                  <div className="inline-block px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-sm font-semibold text-slate-900 mb-6 tabular-nums">
                    Reference: {receipt.refNo}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={buildWhatsAppUrl(
                        companyWaNumber,
                        `Hello ${company.companyName},\nI submitted inquiry ${receipt.refNo}.\nName: ${receipt.customerName}\nCompany: ${receipt.companyName}\nMachine: ${receipt.machineName}\nLocation: ${receipt.city}, ${receipt.state}\nPhone: ${receipt.phone}\nPlease share the GST quotation.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Send Summary on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setReceipt(null)}
                      className="px-5 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Submit Another Inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="inq-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Your Full Name *
                      </label>
                      <input
                        id="inq-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Rajesh Patel"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="inq-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Company / Business / Store Name *
                      </label>
                      <input
                        id="inq-company"
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g., Shree Ram Furniture Works"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="inq-business-type" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Business Type *
                      </label>
                      <select
                        id="inq-business-type"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      >
                        {BUSINESS_TYPES.map((bt) => (
                          <option key={bt} value={bt}>{bt}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inq-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Mobile / WhatsApp Number *
                      </label>
                      <input
                        id="inq-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXXXX"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="inq-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Email (Optional)
                      </label>
                      <input
                        id="inq-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.in"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="inq-city" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        City *
                      </label>
                      <input
                        id="inq-city"
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g., Surat"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="inq-state" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        State *
                      </label>
                      <select
                        id="inq-state"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st.name} value={st.name}>{st.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="inq-machine" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        CNC Machine Model *
                      </label>
                      <select
                        id="inq-machine"
                        value={machineName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMachineName(val);
                          const matched = activeMachines.find(
                            (m) => `${m.name} (${m.modelCode})` === val
                          );
                          setMachineId(matched?.id || '');
                        }}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      >
                        {activeMachines.map((m) => (
                          <option key={m.id} value={`${m.name} (${m.modelCode})`}>
                            {m.name} ({m.modelCode})
                          </option>
                        ))}
                        <option value="Custom Bed Size / Requirement">Custom Bed Size / Requirement</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inq-qty" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Quantity
                      </label>
                      <input
                        id="inq-qty"
                        type="number"
                        min={1}
                        max={1000}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="inq-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Estimated Budget Range
                      </label>
                      <select
                        id="inq-budget"
                        value={budgetRange}
                        onChange={(e) => setBudgetRange(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      >
                        {BUDGET_RANGES.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inq-gst" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        GST Number (Optional)
                      </label>
                      <input
                        id="inq-gst"
                        type="text"
                        value={gstNumber}
                        onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                        placeholder="e.g., 24ABCDE1234F1Z5"
                        className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="inq-details" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Material, Bed Size &amp; Requirement Details
                    </label>
                    <textarea
                      id="inq-details"
                      rows={3}
                      value={requirementDetails}
                      onChange={(e) => setRequirementDetails(e.target.value)}
                      placeholder="Specify material (wood, MDF, marble, granite), thickness, spindle preference, or delivery timeline..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                    />
                  </div>

                  {/* Free Zero-Budget Attachment Alternative */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        Drawing / Design Attachment (Free Alternative)
                      </span>
                      <label className="text-xs font-medium text-[#0284C7] hover:underline cursor-pointer">
                        Note local file name
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) => handleLocalFilePick(e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    <input
                      type="url"
                      value={attachmentUrl}
                      onChange={(e) => setAttachmentUrl(e.target.value)}
                      placeholder="Paste free Google Drive / Dropbox / WeTransfer link (https://...)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
                    />
                    {attachmentName && (
                      <div className="text-[11px] text-slate-600">
                        Noted file: <span className="font-medium text-slate-800">{attachmentName}</span>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Zero-cost setup: share drawings via a free Google Drive/Dropbox link instead of
                      paid cloud storage, or send directly over WhatsApp after submitting.
                    </p>
                  </div>

                  {formError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                      {formError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-slate-500">
                      Your contact details remain strictly private to our sales admin.
                    </span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {submitting ? 'Submitting...' : 'Submit Inquiry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Industrial Footer */}
      <footer id="contact" className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="text-base font-bold text-white mb-2 font-[var(--font-display)]">
              {company.companyName}
            </div>
            <p className="text-slate-400 text-xs leading-relaxed mb-3 max-w-xs">
              {company.tagline}
            </p>
            <div className="text-xs text-slate-400 space-y-1">
              <div>GSTIN: <span className="font-mono text-slate-200">{company.gstNumber}</span></div>
              {company.ownerName && <div>Proprietor: {company.ownerName}</div>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-200 mb-3">Factory &amp; Office</div>
            <div className="text-xs text-slate-400 leading-relaxed space-y-2">
              <p>{company.addressLine1}, {company.city} - {company.pincode}, {company.state}</p>
              {company.addressLine2 && <p>Unit 2: {company.addressLine2}</p>}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-200 mb-3">Contact &amp; Links</div>
            <div className="text-xs text-slate-400 space-y-2">
              <div>Phone: <span className="text-slate-200 tabular-nums">{company.phonePrimary}</span></div>
              {company.phoneSecondary && (
                <div>Alt Phone: <span className="text-slate-200 tabular-nums">{company.phoneSecondary}</span></div>
              )}
              <div>Email: <span className="text-slate-200">{company.email}</span></div>
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 mt-1"
                >
                  Official Website <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500 px-4">
          © {new Date().getFullYear()} {company.companyName}, Ahmedabad. All rights reserved.
        </div>
      </footer>

      {/* Machine Specs Modal */}
      {selectedMachine && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSelectedMachine(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] bg-slate-100">
              <MachineImage
                imageKey={selectedMachine.imageKey}
                imageUrl={selectedMachine.imageUrl}
                alt={selectedMachine.name}
                className="w-full h-full"
              />
              <button
                type="button"
                aria-label="Close specifications"
                onClick={() => setSelectedMachine(null)}
                className="absolute top-3 right-3 p-2 rounded-lg bg-slate-900/80 text-white hover:bg-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              <div className="text-xs text-slate-500 mb-1">
                <span className="font-mono text-slate-700">{selectedMachine.modelCode}</span>
                <span className="mx-1.5">·</span>
                <span>{selectedMachine.category}</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">{selectedMachine.name}</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                {selectedMachine.shortDescription}
              </p>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-sm mb-5">
                {[
                  ['Working Area', selectedMachine.workingArea],
                  ['Spindle Power', selectedMachine.spindlePower],
                  ['Drive System', selectedMachine.driveSystem],
                  ['Control System', selectedMachine.controlSystem],
                  ['Guide Rails', selectedMachine.guideRails || 'Linear Square Guide Rails'],
                  ['Table Type', selectedMachine.tableType || 'Heavy-Duty T-Slot Steel Bed'],
                  ['HSN / GST Rate', `${selectedMachine.hsnCode} · ${selectedMachine.gstRate}% GST`],
                  ['Warranty', `${selectedMachine.warrantyMonths} Months Standard`],
                  ['Lead Time', `${selectedMachine.leadTimeDays} Working Days (approx.)`],
                ].map(([label, val]) => (
                  <div key={label} className="px-4 py-2.5 flex justify-between gap-4">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-medium text-slate-900 text-right">{val}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">Indicative Ex-Works Price</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums font-[var(--font-mono)]">
                    {formatINR(selectedMachine.basePrice)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectMachineForQuote(selectedMachine)}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Request Official Quote
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
