import { Badge } from "@/components/Badge";
import { LanguageToggle } from "@/components/LanguageToggle";
import { getServerI18n } from "@/lib/lang-server";
import { requireSession } from "@/lib/session";

export default async function SettingsPage() {
  const [session, { t }] = await Promise.all([
    requireSession(),
    getServerI18n(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{t.navSettings}</h1>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-base font-semibold text-slate-900">
            {t.accountDetails}
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">{t.patientName}</dt>
              <dd className="font-medium text-slate-900">{session.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">{t.emailLabel}</dt>
              <dd className="text-slate-700">{session.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">{t.roleLabel}</dt>
              <dd>
                <Badge variant="royal">{session.role}</Badge>
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-base font-semibold text-slate-900">
            {t.languagePreference}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{t.languageHelp}</p>
          <div className="mt-4">
            <LanguageToggle />
          </div>
        </div>
      </div>
    </div>
  );
}
