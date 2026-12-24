'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  Grid2x2,
  HeartPulse,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type { BranchRecord, PortalSection, TenantRecord, UserRole } from '@/lib/types';
import { ROLE_META } from '@/lib/gym-rules';

export const SECTION_LABELS: Record<
  PortalSection,
  { label: string; shortLabel: string; icon: typeof LayoutDashboard }
> = {
  overview: { label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
  member_home: { label: 'My Pass', shortLabel: 'Pass', icon: QrCode },
  checkin: { label: 'Check-In Desk', shortLabel: 'Check-In', icon: UserCheck },
  members: { label: 'Members & Leads', shortLabel: 'Members', icon: Users },
  assessments: { label: 'Assessments', shortLabel: 'Forms', icon: ClipboardCheck },
  billing: { label: 'Billing & GST', shortLabel: 'Billing', icon: CreditCard },
  pt: { label: 'PT Portal', shortLabel: 'PT', icon: Dumbbell },
  consultations: { label: 'Consultations', shortLabel: 'Care', icon: HeartPulse },
  branches: { label: 'Branches & CMS', shortLabel: 'Branches', icon: Building2 },
  team: { label: 'Team & Access', shortLabel: 'Team', icon: UserCog },
  reports: { label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  tenants: { label: 'Multi-Tenant', shortLabel: 'Clients', icon: ShieldCheck },
  profile: { label: 'My Profile', shortLabel: 'Profile', icon: UserCircle2 },
};

interface LiquidGlassBottomTrayProps {
  activeSection: PortalSection;
  onSelectSection: (section: PortalSection) => void;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  canSwitchRole?: boolean;
  canSwitchTenant?: boolean;
  homeBranchLabel?: string;
  branches: BranchRecord[];
  selectedBranchId: number | 'all';
  onSelectBranch: (branchId: number | 'all') => void;
  tenants: TenantRecord[];
  activeTenantId: number;
  onSelectTenant: (tenantId: number) => void;
  consultationsEnabled?: boolean;
}

export function LiquidGlassBottomTray({
  activeSection,
  onSelectSection,
  role,
  onChangeRole,
  canSwitchRole = false,
  canSwitchTenant = false,
  homeBranchLabel,
  branches,
  selectedBranchId,
  onSelectBranch,
  tenants,
  activeTenantId,
  onSelectTenant,
  consultationsEnabled = true,
}: LiquidGlassBottomTrayProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const meta = ROLE_META[role];
  const visibleAllowed = meta.allowedSections.filter(
    (sec) => sec !== 'consultations' || consultationsEnabled,
  );
  const primaryTabs = meta.mobilePrimaryTabs
    .filter((sec) => visibleAllowed.includes(sec))
    .slice(0, 4);
  const overflowSections = visibleAllowed.filter(
    (sec) => !primaryTabs.includes(sec),
  );
  const isOverflowActive = overflowSections.includes(activeSection);

  return (
    <>
      <nav
        aria-label="Mobile app navigation"
        data-testid="liquid-glass-bottom-tray"
        className="fixed bottom-3 left-3 right-3 z-50 md:hidden"
      >
        <div className="liquid-glass-tray rounded-[22px] px-1.5 py-1.5">
          <div className="grid grid-cols-5 items-center gap-0.5">
            {primaryTabs.map((sectionId) => {
              const item = SECTION_LABELS[sectionId];
              const Icon = item.icon;
              const active = activeSection === sectionId && !moreOpen;
              return (
                <button
                  key={sectionId}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSelectSection(sectionId);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex flex-col items-center justify-center min-h-[48px] rounded-[16px] px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-[#2667FF] transition-colors duration-150"
                >
                  {active && (
                    <motion.span
                      layoutId="liquid-glass-active-pill"
                      transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                      className="liquid-glass-pill absolute inset-0 rounded-[16px]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-[19px] w-[19px] transition-colors duration-150 ${
                      active ? 'text-[#2667FF]' : 'text-[#24292F]'
                    }`}
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <span
                    className={`relative z-10 mt-1 text-[10px] leading-none whitespace-nowrap transition-colors duration-150 ${
                      active
                        ? 'font-semibold text-[#2667FF]'
                        : 'font-medium text-[#24292F]'
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              aria-label="More navigation and controls"
              className="relative flex flex-col items-center justify-center min-h-[48px] rounded-[16px] px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-[#2667FF] transition-colors duration-150"
            >
              {(moreOpen || isOverflowActive) && (
                <motion.span
                  layoutId="liquid-glass-active-pill"
                  transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                  className="liquid-glass-pill absolute inset-0 rounded-[16px]"
                  aria-hidden="true"
                />
              )}
              <Grid2x2
                className={`relative z-10 h-[19px] w-[19px] ${
                  moreOpen || isOverflowActive ? 'text-[#2667FF]' : 'text-[#24292F]'
                }`}
                strokeWidth={moreOpen || isOverflowActive ? 2.2 : 1.8}
              />
              <span
                className={`relative z-10 mt-1 text-[10px] leading-none whitespace-nowrap ${
                  moreOpen || isOverflowActive
                    ? 'font-semibold text-[#2667FF]'
                    : 'font-medium text-[#24292F]'
                }`}
              >
                Menu
              </span>
            </button>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-label="App menu drawer">
            <motion.button
              type="button"
              aria-label="Close app menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.4, 0, 0.2, 1] }}
              onClick={() => setMoreOpen(false)}
              className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              className="liquid-glass-sheet absolute bottom-0 left-0 right-0 rounded-t-[24px] px-4 pt-3 pb-24 max-h-[78vh] overflow-y-auto"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/15" aria-hidden="true" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-[18px] font-semibold tracking-[-0.025em] text-black">
                    Workspace menu
                  </h2>
                  <p className="text-[12px] text-[#737373]">
                    {meta.label} · Switch modules, branch, or role
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close drawer"
                  className="flex h-11 w-11 items-center justify-center rounded-[12px] mainline-btn-outline"
                >
                  <X className="h-4 w-4 text-black" />
                </button>
              </div>

              {overflowSections.length > 0 && (
                <div className="mb-5">
                  <p className="text-[12px] font-medium text-[#737373] mb-2">Modules</p>
                  <div className="grid grid-cols-2 gap-2">
                    {overflowSections.map((sectionId) => {
                      const item = SECTION_LABELS[sectionId];
                      const Icon = item.icon;
                      const active = activeSection === sectionId;
                      return (
                        <button
                          key={sectionId}
                          type="button"
                          onClick={() => {
                            onSelectSection(sectionId);
                            setMoreOpen(false);
                          }}
                          className={`flex items-center gap-2.5 min-h-[44px] rounded-[12px] px-3 py-2.5 text-left text-[13px] font-medium transition-colors duration-150 ${
                            active
                              ? 'bg-[#2667FF] text-white'
                              : 'bg-white/90 text-black mainline-surface'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {role === 'member' || meta.isBranchLocked ? (
                  <div className="rounded-[12px] bg-white/90 px-3.5 py-2.5 mainline-surface text-[13px] text-[#24292F]">
                    <p className="text-[11px] font-medium text-[#737373]">
                      {role === 'member' ? 'Home studio' : 'Assigned branch scope'}
                    </p>
                    <p className="font-medium text-black mt-0.5">
                      {homeBranchLabel ??
                        branches.find((b) => b.id === selectedBranchId)?.name ??
                        branches[0]?.name ??
                        'Home branch'}
                    </p>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="mobile-branch-select"
                      className="block text-[12px] font-medium text-[#737373] mb-1.5"
                    >
                      Active branch
                    </label>
                    <select
                      id="mobile-branch-select"
                      value={String(selectedBranchId)}
                      onChange={(e) => {
                        const v = e.target.value;
                        onSelectBranch(v === 'all' ? 'all' : Number(v));
                      }}
                      className="w-full min-h-[44px] rounded-[12px] bg-white px-3 text-[14px] text-black mainline-surface focus:outline-2 focus:outline-[#2667FF]"
                    >
                      <option value="all">All branches ({branches.length})</option>
                      {branches.map((b) => (
                        <option key={b.id} value={String(b.id)}>
                          {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {canSwitchTenant && tenants.length > 1 && (
                  <div>
                    <label
                      htmlFor="mobile-tenant-select"
                      className="block text-[12px] font-medium text-[#737373] mb-1.5"
                    >
                      Gym client (multi-tenant)
                    </label>
                    <select
                      id="mobile-tenant-select"
                      value={String(activeTenantId)}
                      onChange={(e) => {
                        onSelectTenant(Number(e.target.value));
                        setMoreOpen(false);
                      }}
                      className="w-full min-h-[44px] rounded-[12px] bg-white px-3 text-[14px] text-black mainline-surface focus:outline-2 focus:outline-[#2667FF]"
                    >
                      {tenants.map((t) => (
                        <option key={t.id} value={String(t.id)}>
                          {t.name} ({t.domain})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {canSwitchRole && (
                  <div>
                    <label
                      htmlFor="mobile-role-select"
                      className="block text-[12px] font-medium text-[#737373] mb-1.5"
                    >
                      Switch RBAC role view
                    </label>
                    <select
                      id="mobile-role-select"
                      value={role}
                      onChange={(e) => {
                        const nextRole = e.target.value as UserRole;
                        onChangeRole(nextRole);
                        setMoreOpen(false);
                      }}
                      className="w-full min-h-[44px] rounded-[12px] bg-white px-3 text-[14px] text-black mainline-surface focus:outline-2 focus:outline-[#2667FF]"
                    >
                      {(Object.keys(ROLE_META) as UserRole[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_META[r].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1 text-[12px] text-[#737373]">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                  <span>INR · IST (Asia/Kolkata) · 18% GST active</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
