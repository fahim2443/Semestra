'use client';

import { Check, Sparkles, Zap, Crown, Rocket } from 'lucide-react';

const plans = [
  {
    name: 'Free',
    price: 0,
    period: '',
    storage: '1 GB',
    description: 'Get started with basic storage for your university group.',
    icon: Zap,
    features: [
      '1 GB storage per university group',
      'Unlimited uploads (within limit)',
      'Community support',
      'Basic file sharing',
    ],
    cta: 'Current Plan',
    highlighted: false,
    disabled: true,
  },
  {
    name: 'Standard',
    price: 5,
    period: '/month',
    storage: '100 GB',
    description: 'More room for growing university communities.',
    icon: Sparkles,
    features: [
      '100 GB storage per university group',
      'Unlimited uploads (within limit)',
      'Priority support',
      'Advanced file sharing',
      'Storage analytics',
    ],
    cta: 'Upgrade to Standard',
    highlighted: false,
    disabled: false,
  },
  {
    name: 'Growth',
    price: 15,
    period: '/month',
    storage: '500 GB',
    description: 'Perfect for active universities with large material libraries.',
    icon: Rocket,
    features: [
      '500 GB storage per university group',
      'Unlimited uploads (within limit)',
      'Priority support',
      'Advanced file sharing',
      'Storage analytics',
      'Bulk upload support',
      'Custom branding',
    ],
    cta: 'Upgrade to Growth',
    highlighted: true,
    disabled: false,
  },
  {
    name: 'Pro',
    price: 29,
    period: '/month',
    storage: '1 TB',
    description: 'Maximum storage for the largest academic communities.',
    icon: Crown,
    features: [
      '1 TB storage per university group',
      'Unlimited uploads (within limit)',
      'Dedicated support',
      'Advanced file sharing',
      'Storage analytics',
      'Bulk upload support',
      'Custom branding',
      'API access',
      'Admin dashboard',
    ],
    cta: 'Upgrade to Pro',
    highlighted: false,
    disabled: false,
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-[80vh] py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-surface-900 dark:text-white mb-4">
          Simple, transparent pricing
        </h1>
        <p className="text-lg text-surface-500 dark:text-surface-400 max-w-2xl mx-auto">
          Every university group starts with 1 GB free. Upgrade when your community needs more space.
        </p>
      </div>

      {/* Plans grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 max-w-7xl mx-auto">
        {plans.map((plan) => {
          const Icon = plan.icon;
          return (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-2xl border p-6 transition-all ${
                plan.highlighted
                  ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 dark:border-brand-400 shadow-lg shadow-brand-500/10 scale-[1.02]'
                  : 'border-surface-200 bg-white dark:border-surface-800 dark:bg-surface-900 hover:border-surface-300 dark:hover:border-surface-700'
              }`}
            >
              {/* Recommended badge */}
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                    <Sparkles className="h-3 w-3" />
                    Recommended
                  </span>
                </div>
              )}

              {/* Icon & name */}
              <div className="flex items-center gap-3 mb-4">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    plan.highlighted
                      ? 'bg-brand-100 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400'
                      : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-surface-900 dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="text-xs text-surface-500 dark:text-surface-400">
                    {plan.storage} storage
                  </p>
                </div>
              </div>

              {/* Price */}
              <div className="mb-4">
                <div className="flex items-baseline gap-1">
                  {plan.price === 0 ? (
                    <span className="text-3xl font-bold text-surface-900 dark:text-white">Free</span>
                  ) : (
                    <>
                      <span className="text-3xl font-bold text-surface-900 dark:text-white">
                        ${plan.price}
                      </span>
                      <span className="text-sm text-surface-500 dark:text-surface-400">
                        {plan.period}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">
                  {plan.description}
                </p>
              </div>

              {/* Features */}
              <ul className="mb-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check
                      className={`h-4 w-4 mt-0.5 flex-shrink-0 ${
                        plan.highlighted
                          ? 'text-brand-600 dark:text-brand-400'
                          : 'text-green-500 dark:text-green-400'
                      }`}
                    />
                    <span className="text-surface-700 dark:text-surface-300">{feature}</span>
                  </li>
                ))}
              </ul>

              {/* CTA */}
              <button
                disabled={plan.disabled}
                className={`w-full rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                  plan.highlighted
                    ? 'bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-600'
                    : plan.disabled
                    ? 'bg-surface-100 text-surface-400 cursor-not-allowed dark:bg-surface-800 dark:text-surface-500'
                    : 'bg-surface-900 text-white hover:bg-surface-800 dark:bg-surface-100 dark:text-surface-900 dark:hover:bg-surface-200'
                }`}
              >
                {plan.cta}
              </button>
            </div>
          );
        })}
      </div>

      {/* FAQ / info */}
      <div className="mt-16 text-center">
        <p className="text-sm text-surface-500 dark:text-surface-400">
          Storage limits apply per university group. All members share the same pool.
          <br />
          Need a custom plan?{' '}
          <a
            href="mailto:support@semestra.app"
            className="text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 font-medium"
          >
            Contact us
          </a>
        </p>
      </div>
    </div>
  );
}
