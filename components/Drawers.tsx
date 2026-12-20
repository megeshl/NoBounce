import React from 'react';
import { Check, Lock, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

import { DPDP_EXCLUDED_FIELDS, DPDP_SHARED_FIELDS } from '@/data/scenario';
import { useNoBounceStore } from '@/engine/store';

export const AuditLogDrawer: React.FC = () => {
  const { auditDrawerOpen, setAuditDrawerOpen, auditLog, activeCaseToken, caseTokenExpired } =
    useNoBounceStore();

  return (
    <AnimatePresence>
      {auditDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[940] bg-black/65 backdrop-blur-sm flex justify-end"
          onClick={() => setAuditDrawerOpen(false)}
        >
          <motion.aside
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#0F182A] border-l border-[#293C5E] p-5 flex flex-col shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1C2A45]">
              <div>
                <h2 className="text-base font-semibold text-white">Audit log</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Who saw what, when. Case token:{' '}
                  <span className="font-mono text-slate-200">{activeCaseToken}</span>{' '}
                  {caseTokenExpired ? (
                    <span className="text-amber-300">(expired on handover)</span>
                  ) : (
                    <span className="text-[#2FBF71]">(active)</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C2A45]"
                aria-label="Close audit log"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-[#1C2A45] mt-1">
              {auditLog.map((ev) => (
                <div key={ev.id} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-200 font-medium">{ev.actor}</span>
                    <span className="text-slate-400 tabular-nums">{ev.simTimeLabel}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{ev.message}</p>
                  {ev.fieldsShared && ev.fieldsShared.length > 0 && (
                    <div className="text-[10px] text-[#2FBF71] font-mono pt-0.5">
                      Fields shared: {ev.fieldsShared.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const PrivacyDrawer: React.FC = () => {
  const { privacyDrawerOpen, setPrivacyDrawerOpen, activeCaseToken, caseTokenExpired } =
    useNoBounceStore();

  return (
    <AnimatePresence>
      {privacyDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[940] bg-black/65 backdrop-blur-sm flex justify-end"
          onClick={() => setPrivacyDrawerOpen(false)}
        >
          <motion.aside
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#0F182A] border-l border-[#293C5E] p-5 flex flex-col gap-5 overflow-y-auto subtle-scroll shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1C2A45]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#2FBF71]" />
                <div>
                  <h2 className="text-base font-semibold text-white">Data minimisation</h2>
                  <p className="text-xs text-slate-400">Aligned with DPDP Act 2023 principles</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1C2A45]"
                aria-label="Close privacy panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-slate-200 font-medium">
                <Lock className="w-3.5 h-3.5 text-[#2FBF71]" />
                <span>Ephemeral case token: {activeCaseToken}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Status:{' '}
                <strong className={caseTokenExpired ? 'text-amber-300' : 'text-[#2FBF71]'}>
                  {caseTokenExpired ? 'Expired after handover' : 'Active until handover'}
                </strong>
                . Hospitals receive clinical readiness context only — no persistent identity trail.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-white">Fields shared in pre-alert</h3>
              <div className="divide-y divide-[#1C2A45] rounded-xl bg-[#131E33] border border-[#1C2A45] px-3.5">
                {DPDP_SHARED_FIELDS.map((item) => (
                  <div key={item.field} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-white font-medium">
                        <Check className="w-3.5 h-3.5 text-[#2FBF71]" />
                        {item.field}
                      </span>
                      <span className="font-mono text-[10px] text-slate-300 truncate max-w-[160px]">
                        {item.example}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 pl-5">{item.purpose}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-white">Never collected or transmitted</h3>
              <div className="rounded-xl bg-[#0B1220] border border-[#1C2A45] p-3.5 space-y-1.5 text-xs text-slate-300">
                {DPDP_EXCLUDED_FIELDS.map((field) => (
                  <div key={field} className="flex items-center gap-2">
                    <X className="w-3.5 h-3.5 text-[#E5484D]" />
                    <span>{field}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
