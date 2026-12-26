import { LanguageToggle } from "@/components/LanguageToggle";
import { getServerI18n } from "@/lib/lang-server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const { t } = await getServerI18n();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-royal-50 via-white to-slate-100 px-4 py-12">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-royal-600 text-base font-bold text-white shadow-sm">
            C
          </span>
          <div>
            <div className="text-base font-bold text-slate-900">{t.appTitle}</div>
            <div className="text-xs text-slate-500">{t.appSubtitle}</div>
          </div>
        </div>
        <LanguageToggle />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-soft">
        <h1 className="text-xl font-semibold text-slate-900">{t.loginTitle}</h1>
        <p className="mt-1 text-sm text-slate-500">{t.loginSubtitle}</p>

        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
