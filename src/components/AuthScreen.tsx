import React, { useState, FormEvent } from "react";
import { ArrowLeft, ArrowRight, Mail, Lock, Building, Briefcase, CheckCircle2, XCircle, Shield } from "lucide-react";
import { User as UserType } from "../types";

interface AuthScreenProps {
  onAuthSuccess: (user: UserType) => void;
  onBack: () => void;
}

export default function AuthScreen({ onAuthSuccess, onBack }: AuthScreenProps) {
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [companyName, setCompanyName] = useState<string>("");
  const [companyType, setCompanyType] = useState<string>("Baumeister");
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const TRADES = [
    "Baumeister",
    "Trockenbau",
    "Elektriker",
    "Installateur",
    "Maler",
    "Bodenleger",
    "Fassadenbau",
    "Sonstiges"
  ];

  // RFC 5322 Compliant Email Evaluation Regex
  const RFC5322_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

  // Password Complexity Evaluators
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>\-_=+]/.test(password);
  const isPasswordValid = hasMinLength && hasUpper && hasLower && hasNumber && hasSpecial;

  const isEmailValid = RFC5322_EMAIL_REGEX.test(email);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setTouched({ email: true, password: true, companyName: true });

    if (!email || !password) {
      setError("Bitte fülle alle Pflichtfelder vollständig aus.");
      return;
    }

    if (!isEmailValid) {
      setError("Bitte gib eine gültige E-Mail-Adresse ein (RFC 5322 Standard).");
      return;
    }

    if (!isPasswordValid) {
      setError("Das Passwort erfüllt nicht die erforderlichen Sicherheitskriterien.");
      return;
    }

    if (!isLogin && !companyName.trim()) {
      setError("Bitte gib deinen offiziellen Firmennamen an.");
      return;
    }

    const finalUser: UserType = {
      email,
      companyName: isLogin ? (companyName || "Hofer Bau GmbH") : companyName,
      companyType,
      subscriptionPlan: "Free"
    };

    localStorage.setItem("userSession", JSON.stringify(finalUser));
    onAuthSuccess(finalUser);
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col font-sans selection:bg-blue-200 overflow-x-hidden">
      
      <header className="p-6">
        <button
          onClick={onBack}
          tabIndex={0}
          className="min-h-[48px] px-4 py-2.5 flex items-center gap-2 text-zinc-600 hover:text-zinc-900 font-medium transition-colors rounded-xl focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Zurück zur Startseite</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 md:p-8">
        <div className="w-full max-w-md bg-white p-6 sm:p-10 rounded-3xl border border-zinc-200 shadow-sm transition-all">
          
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl mx-auto mb-4 shadow-md shadow-blue-600/20">
              R
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-zinc-900 mb-2">
              {isLogin ? "Willkommen zurück" : "Konto erstellen"}
            </h1>
            <div className="inline-block px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full border border-emerald-200 mb-3">
              🎁 1 Tag Vollzugriff kostenlos (24h Testphase)
            </div>
            <p className="text-zinc-500 text-sm sm:text-base">
              {isLogin ? "Melde dich an, um deine Bauverträge zu prüfen." : "Sichere Zugänge für Bauunternehmer & Ingenieure."}
            </p>
          </div>

          {/* Demographically Compliant User Profile Showcase */}
          <div className="mb-6 p-3.5 bg-blue-50/70 border border-blue-100 rounded-2xl flex items-center gap-3">
            <img 
              src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80" 
              alt="Profilbild von DI Markus Hofer – Baumeister & Bauingenieur" 
              className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
            />
            <div className="text-xs">
              <p className="font-semibold text-zinc-900 flex items-center gap-1">
                <span>DI Markus Hofer</span>
                <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-1.5 py-0.5 rounded-full">Verifiziert</span>
              </p>
              <p className="text-zinc-500">Baumeister & Bauingenieur (Wien / Linz)</p>
            </div>
          </div>

          {/* Accessible Error Container */}
          <div aria-live="polite" className="aria-live-container">
            {error && (
              <div role="alert" className="p-4 bg-red-50 text-red-700 rounded-2xl mb-6 text-sm font-medium border border-red-200 animate-shake flex items-start gap-2">
                <XCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                <div>{error}</div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            
            {!isLogin && (
              <>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-zinc-700">Firmenname *</label>
                  <div className="relative">
                    <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <input
                      type="text"
                      tabIndex={0}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="z.B. Hofer Bau GmbH"
                      className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-zinc-50 border rounded-xl text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none transition-all ${
                        touched.companyName && !companyName.trim() ? "border-red-500 bg-red-50/20" : "border-zinc-200"
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-zinc-700">Gewerke</label>
                  <div className="relative">
                    <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <select
                      tabIndex={0}
                      value={companyType}
                      onChange={(e) => setCompanyType(e.target.value)}
                      className="w-full min-h-[48px] pl-11 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none transition-all appearance-none"
                    >
                      {TRADES.map((trade) => (
                        <option key={trade} value={trade}>{trade}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-zinc-700">E-Mail Adresse *</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="email"
                  tabIndex={0}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, email: true }))}
                  placeholder="m.hofer@hofer-bau.at"
                  className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-zinc-50 border rounded-xl text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none transition-all ${
                    touched.email && !isEmailValid ? "border-red-500 bg-red-50/20" : "border-zinc-200"
                  }`}
                />
              </div>
              {touched.email && email && !isEmailValid && (
                <p className="text-xs text-red-600 font-medium">Ungültige E-Mail Adresse (z.B. name@domain.at)</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-zinc-700">Passwort *</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="password"
                  tabIndex={0}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched(prev => ({ ...prev, password: true }))}
                  placeholder="••••••••"
                  className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-zinc-50 border rounded-xl text-zinc-900 placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none transition-all ${
                    touched.password && !isPasswordValid ? "border-red-500 bg-red-50/20" : "border-zinc-200"
                  }`}
                />
              </div>

              {/* Password Kriterien Matrix */}
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 text-xs space-y-1 mt-2">
                <span className="font-semibold text-zinc-600 block mb-1">Passwortanforderungen:</span>
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  <span className={hasMinLength ? "text-emerald-700 flex items-center gap-1 font-medium" : "text-zinc-400 flex items-center gap-1"}>
                    {hasMinLength ? <CheckCircle2 className="w-3 h-3" /> : "•"} Mind. 8 Zeichen
                  </span>
                  <span className={hasUpper ? "text-emerald-700 flex items-center gap-1 font-medium" : "text-zinc-400 flex items-center gap-1"}>
                    {hasUpper ? <CheckCircle2 className="w-3 h-3" /> : "•"} Großbuchstabe
                  </span>
                  <span className={hasLower ? "text-emerald-700 flex items-center gap-1 font-medium" : "text-zinc-400 flex items-center gap-1"}>
                    {hasLower ? <CheckCircle2 className="w-3 h-3" /> : "•"} Kleinbuchstabe
                  </span>
                  <span className={hasNumber ? "text-emerald-700 flex items-center gap-1 font-medium" : "text-zinc-400 flex items-center gap-1"}>
                    {hasNumber ? <CheckCircle2 className="w-3 h-3" /> : "•"} Zahl
                  </span>
                  <span className={hasSpecial ? "text-emerald-700 flex items-center gap-1 font-medium" : "text-zinc-400 flex items-center gap-1"}>
                    {hasSpecial ? <CheckCircle2 className="w-3 h-3" /> : "•"} Sonderzeichen
                  </span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              tabIndex={0}
              className="w-full min-h-[48px] py-3.5 mt-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
            >
              <span>{isLogin ? "Anmelden" : "Konto erstellen"}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>

          <div className="mt-8 text-center border-t border-zinc-100 pt-6">
            <p className="text-zinc-500 text-sm">
              {isLogin ? "Noch kein Konto?" : "Bereits registriert?"}{" "}
              <button
                tabIndex={0}
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError(null);
                }}
                className="min-h-[48px] px-2 py-1 text-blue-600 font-semibold hover:underline inline-flex items-center focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none rounded-lg"
              >
                {isLogin ? "Jetzt registrieren" : "Hier anmelden"}
              </button>
            </p>
          </div>

        </div>
      </main>

    </div>
  );
}

