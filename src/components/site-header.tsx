"use client";

import Link from "next/link";
import { ArrowUpRight, Gauge, Menu, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Badge } from "@/components/ui/badge";

const mobileLinkClassName =
  "flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-white/85 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400 shadow-xs">
            <Gauge className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-bold tracking-tight">TokenWise</span>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">
              by Meterline
            </span>
          </span>
        </Link>

        <nav
          className="hidden items-center gap-2 sm:flex sm:gap-4"
          aria-label="Primary navigation"
        >
          <Link
            href="/#optimizer"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Calculator
          </Link>
          <Link
            href="/results"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Results
          </Link>
          <Link
            href="/#methodology"
            className="text-sm font-medium text-slate-600 transition-colors hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Methodology
          </Link>
          <Badge variant="savings" className="hidden md:inline-flex">
            6 providers · 21 models
          </Badge>
          <Link
            href="/#optimizer"
            className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Audit spend
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>

        <div className="sm:hidden">
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <button
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Trigger>

            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/40 backdrop-blur-sm" />
              <Dialog.Content className="fixed inset-y-0 right-0 z-[61] flex h-dvh w-[min(22rem,calc(100vw-1.5rem))] flex-col border-l border-border bg-white p-6 shadow-2xl focus:outline-none sm:hidden">
                <div className="flex items-center justify-between gap-4">
                  <Dialog.Title className="text-base font-semibold text-slate-950">
                    Navigate TokenWise
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close navigation menu"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                <Dialog.Description className="mt-1 text-sm text-slate-500">
                  Choose a section of TokenWise.
                </Dialog.Description>

                <nav
                  className="mt-8 flex flex-col gap-1"
                  aria-label="Mobile primary navigation"
                >
                  <Dialog.Close asChild>
                    <Link href="/#optimizer" className={mobileLinkClassName}>
                      Calculator
                    </Link>
                  </Dialog.Close>
                  <Dialog.Close asChild>
                    <Link href="/results" className={mobileLinkClassName}>
                      Results
                    </Link>
                  </Dialog.Close>
                  <Dialog.Close asChild>
                    <Link href="/#methodology" className={mobileLinkClassName}>
                      Methodology
                    </Link>
                  </Dialog.Close>
                </nav>

                <div className="mt-auto border-t border-border pt-5">
                  <Dialog.Close asChild>
                    <Link
                      href="/#optimizer"
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Audit spend
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Dialog.Close>
                  <p className="mt-4 text-center text-xs text-slate-500">
                    6 providers · 21 models
                  </p>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}
