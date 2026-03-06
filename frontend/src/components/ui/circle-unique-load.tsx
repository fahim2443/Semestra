"use client";
import React from "react";
import { PlusIcon } from "lucide-react";

type LoadingProps = {
  /** Whether to use min-h-screen for full-page centering */
  screenHFull?: boolean;
  /** Optional message displayed below the spinner */
  message?: string;
  /** Use minimal inline version (no full-page centering) */
  inline?: boolean;
};

export default function Loading({
  screenHFull = true,
  message,
  inline = false,
}: LoadingProps) {
  const [state, setState] = React.useState("_");
  const [loadText, setLoadText] = React.useState("Fetching");

  React.useEffect(() => {
    const interval = setInterval(() => {
      if (state === "_") {
        setState("__");
        setLoadText("Fetching");
      } else if (state === "__") {
        setState(".");
        setLoadText("Loading");
      } else if (state === ".") {
        setState("..");
        setLoadText("Updating");
      } else if (state === "..") {
        setState("...");
        setLoadText("Fixing");
      } else {
        setState("_");
        setLoadText("Fetching");
      }
    }, 400);

    return () => clearInterval(interval);
  }, [state]);

  const getBorderColor = (text: string) => {
    switch (text) {
      case "Fetching":
        return "border-lime-400 text-lime-400";
      case "Loading":
        return "border-sky-400 text-sky-400";
      case "Updating":
        return "border-yellow-400 text-yellow-400";
      case "Fixing":
        return "border-orange-400 text-orange-400";
      default:
        return "border-lime-400 text-lime-400";
    }
  };

  const colorClass = getBorderColor(loadText);

  const content = (
    <>
      <div
        className={`p-1 border border-dashed rounded-full animate-spin ${colorClass}`}
      >
        <div
          className={`w-16 h-16 border-4 border-dashed rounded-full flex justify-center items-center animate-spin ${colorClass}`}
        >
          <PlusIcon />
        </div>
      </div>

      <p className="text-sm font-bold uppercase tracking-widest text-center mt-2 text-surface-600 dark:text-surface-400">
        {message || loadText}
        <span className={`ml-1 ${colorClass}`}>{state}</span>
      </p>
    </>
  );

  if (inline) {
    return (
      <div className="relative flex flex-col items-center justify-center">
        {content}
      </div>
    );
  }

  return (
    <div
      className={`${screenHFull ? "min-h-[60vh]" : ""} relative flex flex-col items-center justify-center`}
    >
      {content}
    </div>
  );
}
