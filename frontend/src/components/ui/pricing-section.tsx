"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TimelineContent } from "@/components/ui/timeline-animation";
import { VerticalCutReveal } from "@/components/ui/vertical-cut-reveal";
import NumberFlow from "@number-flow/react";
import { useRef } from "react";
import { Zap, Sparkles, Rocket, Crown } from "lucide-react";

const plans = [
  {
    name: "Free",
    description: "Get started with basic storage for your university group.",
    price: 0,
    storage: "1 GB",
    buttonText: "Current Plan",
    buttonVariant: "outline" as const,
    disabled: true,
    icon: Zap,
    includes: [
      "Free includes:",
      "1 GB storage per group",
      "Unlimited uploads (within limit)",
      "Community support",
      "Basic file sharing",
    ],
  },
  {
    name: "Standard",
    description: "More room for growing university communities.",
    price: 5,
    storage: "100 GB",
    buttonText: "Upgrade to Standard",
    buttonVariant: "outline" as const,
    icon: Sparkles,
    includes: [
      "Everything in Free, plus:",
      "100 GB storage per group",
      "Priority support",
      "Advanced file sharing",
      "Storage analytics",
    ],
  },
  {
    name: "Growth",
    description:
      "Perfect for active universities with large material libraries.",
    price: 15,
    storage: "500 GB",
    buttonText: "Upgrade to Growth",
    buttonVariant: "default" as const,
    popular: true,
    icon: Rocket,
    includes: [
      "Everything in Standard, plus:",
      "500 GB storage per group",
      "Bulk upload support",
      "Custom branding",
      "Advanced analytics",
    ],
  },
  {
    name: "Pro",
    description: "Maximum storage for the largest academic communities.",
    price: 29,
    storage: "1 TB",
    buttonText: "Upgrade to Pro",
    buttonVariant: "outline" as const,
    icon: Crown,
    includes: [
      "Everything in Growth, plus:",
      "1 TB storage per group",
      "Dedicated support",
      "API access",
      "Admin dashboard",
    ],
  },
];

export default function PricingSection() {
  const pricingRef = useRef<HTMLDivElement>(null);

  const revealVariants = {
    visible: (i: number) => ({
      y: 0,
      opacity: 1,
      filter: "blur(0px)",
      transition: {
        delay: i * 0.4,
        duration: 0.5,
      },
    }),
    hidden: {
      filter: "blur(10px)",
      y: -20,
      opacity: 0,
    },
  };

  return (
    <div
      className="min-h-[calc(100vh-4rem)] mx-auto relative overflow-x-hidden"
      ref={pricingRef}
    >

      <article className="text-center mb-6 pt-16 sm:pt-20 max-w-3xl mx-auto space-y-2 relative z-50 px-4">
        <h2 className="text-3xl sm:text-4xl font-medium text-gray-900 dark:text-white">
          <VerticalCutReveal
            splitBy="words"
            staggerDuration={0.15}
            staggerFrom="first"
            reverse={true}
            containerClassName="justify-center"
            transition={{
              type: "spring",
              stiffness: 250,
              damping: 40,
              delay: 0,
            }}
          >
            Simple pricing for your university
          </VerticalCutReveal>
        </h2>

        <TimelineContent
          as="p"
          animationNum={0}
          timelineRef={pricingRef}
          customVariants={revealVariants}
          className="text-gray-500 dark:text-gray-400"
        >
          Every university group starts free. Upgrade when your community needs
          more space.
        </TimelineContent>
      </article>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 max-w-6xl gap-4 py-6 mx-auto px-4">
        {plans.map((plan, index) => (
          <TimelineContent
            key={plan.name}
            as="div"
            animationNum={1 + index}
            timelineRef={pricingRef}
            customVariants={revealVariants}
          >
            <Card
              className={`relative h-full flex flex-col border-gray-200 dark:border-neutral-800 text-gray-900 dark:text-white ${
                plan.popular
                  ? "bg-white/80 dark:bg-neutral-900/90 shadow-xl shadow-brand-500/10 dark:shadow-brand-500/20 ring-2 ring-brand-500/30 z-20"
                  : "bg-white/60 dark:bg-neutral-900/70 backdrop-blur-sm z-10"
              }`}
            >
              <CardHeader className="text-left">
                <div className="flex items-center gap-2 mb-2">
                  <plan.icon className="h-5 w-5 text-brand-400" />
                  <h3 className="text-2xl">{plan.name}</h3>
                </div>
                <div className="flex items-baseline">
                  {plan.price === 0 ? (
                    <span className="text-4xl font-semibold">Free</span>
                  ) : (
                    <>
                      <span className="text-4xl font-semibold">
                        $
                        <NumberFlow
                          format={{ currency: "USD" }}
                          value={plan.price}
                          className="text-4xl font-semibold"
                        />
                      </span>
                      <span className="text-gray-300 ml-1">/month</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{plan.storage} storage</p>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-4 mt-2">{plan.description}</p>
              </CardHeader>

              <CardContent className="pt-0 flex-1 flex flex-col">
                <button
                  disabled={plan.disabled}
                  className={`w-full mb-6 p-3 text-base rounded-xl transition-all ${
                    plan.disabled
                      ? "bg-gray-100 dark:bg-neutral-800 text-gray-400 dark:text-neutral-500 cursor-not-allowed border border-gray-200 dark:border-neutral-700"
                      : plan.popular
                        ? "bg-gradient-to-t from-brand-600 to-brand-500 shadow-lg shadow-brand-500/30 border border-brand-500 text-white hover:from-brand-500 hover:to-brand-400"
                        : "bg-gradient-to-t from-gray-800 to-gray-600 dark:from-neutral-950 dark:to-neutral-600 shadow-lg shadow-gray-900/20 dark:shadow-neutral-900 border border-gray-700 dark:border-neutral-800 text-white hover:from-gray-700 hover:to-gray-500 dark:hover:from-neutral-900 dark:hover:to-neutral-500"
                  }`}
                >
                  {plan.buttonText}
                </button>

                <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-neutral-700 flex-1">
                  <h4 className="font-medium text-sm mb-3">
                    {plan.includes[0]}
                  </h4>
                  <ul className="space-y-2">
                    {plan.includes.slice(1).map((feature, featureIndex) => (
                      <li
                        key={featureIndex}
                        className="flex items-center gap-2"
                      >
                        <span className="h-2 w-2 bg-gray-400 dark:bg-neutral-500 rounded-full flex-shrink-0" />
                        <span className="text-sm text-gray-600 dark:text-gray-300">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TimelineContent>
        ))}
      </div>

      {/* Bottom info */}
      <div className="relative z-50 text-center pb-12 px-4">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Storage limits apply per university group. All members share the same pool.
          <br />
          Need a custom plan?{" "}
          <a
            href="mailto:support@semestra.app"
            className="text-brand-400 hover:text-brand-300 font-medium transition-colors"
          >
            Contact us
          </a>
        </p>
      </div>
    </div>
  );
}
