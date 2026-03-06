import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { ShimmerLink } from "@/components/ui/shimmer-button";
import { HomeIcon, SearchIcon } from "lucide-react";
import Link from "next/link";

interface NotFoundProps {
  /** The error code to display (e.g. 404, 500) */
  code?: string;
  /** Description text below the code */
  description?: string;
}

export function NotFound({
  code = "404",
  description = "The page you're looking for might have been moved or doesn't exist.",
}: NotFoundProps) {
  return (
    <div className="relative flex min-h-[60vh] w-full items-center justify-center overflow-hidden">
      <Empty>
        <EmptyHeader>
          <EmptyTitle
            className="font-extrabold text-9xl text-gray-900 dark:text-white"
            style={{
              maskImage: "linear-gradient(to bottom, black 20%, transparent 80%)",
              WebkitMaskImage: "linear-gradient(to bottom, black 20%, transparent 80%)",
            }}
          >
            {code}
          </EmptyTitle>
          <EmptyDescription className="-mt-8 text-nowrap text-gray-600 dark:text-surface-400">
            {description}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex gap-2">
            <ShimmerLink href="/" className="inline-flex items-center gap-2">
              <HomeIcon className="size-4" />
              Go Home
            </ShimmerLink>

            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-gray-300 dark:border-surface-700 text-sm font-medium text-gray-700 dark:text-surface-300 hover:bg-gray-50 dark:hover:bg-surface-800 transition-colors"
            >
              <SearchIcon className="size-4" />
              Search
            </Link>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  );
}
