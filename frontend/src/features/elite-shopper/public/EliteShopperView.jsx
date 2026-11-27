import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ClientTopNav from "../../client/components/ClientTopNav";
import StoreFooter from "../../client/components/StoreFooter";
import getApiErrorMessage from "../../../core/utils/apiError";
import eliteShopperApi from "../api";
import StoreIcon from "../../client/components/StoreIcon";
import { amountLabel, eventPhase, prizeProductPath, rankLabel, standingProgress, winnerPodium } from "./eliteShopperViewModel";

const date=value=>new Intl.DateTimeFormat("en-IN",{dateStyle:"long",timeZone:"Asia/Kolkata"}).format(new Date(value));
const medals = ["trophy", "medal", "award"];

export default function EliteShopperView(){
  const [events,setEvents]=useState([]),[selected,setSelected]=useState(""),[event,setEvent]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState("");
  useEffect(()=>{let active=true;eliteShopperApi.listPublic().then(items=>{if(!active)return;const list=items||[];setEvents(list);setSelected(list[0]?.slug||"");}).catch(err=>active&&setError(getApiErrorMessage(err,"Unable to load Elite Shopper events."))).finally(()=>active&&setLoading(false));return()=>{active=false;};},[]);
  useEffect(()=>{if(!selected)return;let active=true;eliteShopperApi.getPublic(selected).then(data=>active&&setEvent(data)).catch(err=>active&&setError(getApiErrorMessage(err,"Unable to load this challenge."))).finally(()=>active&&setLoading(false));return()=>{active=false;};},[selected]);
  const progress=event?.myStanding?standingProgress(event.myStanding):null;
  return (
      <div className="min-h-screen bg-[#f8f7ff]">
          <ClientTopNav />
          <main id="main-content">
              <section className="relative overflow-hidden bg-[linear-gradient(135deg,#17112d,#42237a_55%,#7c3aed)] px-4 py-16 text-white sm:py-24">
                  <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-300/20 blur-3xl" />
                  <div className="relative mx-auto max-w-6xl">
                      <p className="text-sm font-bold uppercase tracking-[.3em] text-amber-300">
                          Villpo rewards
                      </p>
                      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
                          <div>
                              <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
                                  {event?.name || "Elite Shopper"}
                              </h1>
                              <p className="mt-4 max-w-2xl text-lg text-violet-100">
                                  Shop, climb the leaderboard, and become the
                                  first achiever of one of three exclusive
                                  prizes.
                              </p>
                          </div>
                          {events.length > 1 && (
                              <select
                                  value={selected}
                                  onChange={(e) => setSelected(e.target.value)}
                                  className="rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white"
                              >
                                  <option className="text-slate-900" value="">
                                      Choose event
                                  </option>
                                  {events.map((item) => (
                                      <option
                                          className="text-slate-900"
                                          key={item.slug}
                                          value={item.slug}
                                      >
                                          {item.name}
                                      </option>
                                  ))}
                              </select>
                          )}
                      </div>
                      {event && (
                          <div className="mt-8 flex flex-wrap gap-3 text-sm">
                              <span className="rounded-full bg-amber-300 px-4 py-2 font-bold text-violet-950">
                                  {eventPhase(event)}
                              </span>
                              <span className="rounded-full border border-white/25 px-4 py-2">
                                  {date(event.startAt)} – {date(event.endAt)}
                              </span>
                          </div>
                      )}
                  </div>
              </section>
              <div className="mx-auto max-w-6xl px-4 py-10">
                  {error && (
                      <p
                          role="alert"
                          className="rounded-2xl bg-red-50 p-4 text-red-700"
                      >
                          {error}
                      </p>
                  )}
                  {loading && (
                      <p className="py-16 text-center text-slate-500">
                          Loading challenge…
                      </p>
                  )}
                  {!loading && !event && !error && (
                      <p className="py-16 text-center text-slate-500">
                          No Elite Shopper event is published yet.
                      </p>
                  )}
                  {event && (
                      <>
                          <section className="grid gap-5 md:grid-cols-3">
                              {event.prizes.map((prize, index) => (
                                  <article
                                      key={prize.position}
                                      className={`rounded-3xl border p-6 shadow-sm ${index === 0 ? "border-amber-300 bg-amber-50" : "border-violet-100 bg-white"}`}
                                  >
                                      <span className="inline-flex text-amber-500">
                                          <StoreIcon name={medals[index]} />
                                      </span>
                                      <p className="mt-4 text-xs font-bold uppercase tracking-widest text-violet-600">
                                          Prize {prize.position}
                                      </p>
                                      <h2 className="mt-1 text-2xl font-black text-slate-900">
                                          Spend {amountLabel(prize.threshold)}
                                      </h2>
                                      <p className="mt-3 min-h-12 text-slate-600">
                                          {prize.prizeText}
                                      </p>
                                      <Link
                                          to={prizeProductPath(prize)}
                                          className="mt-5 inline-flex font-bold text-violet-700 hover:text-violet-900"
                                      >
                                          View prize product →
                                      </Link>
                                  </article>
                              ))}
                          </section>
                          <section className="mt-10 rounded-3xl bg-gradient-to-r from-amber-50 to-white p-6 shadow-sm sm:p-8">
                              <h2 className="mt-1 text-2xl font-black text-slate-900">
                                  FIFO winner podium
                              </h2>
                              <div className="mt-5 grid gap-4 md:grid-cols-3">
                                  {winnerPodium(event.winners).length ? (
                                      winnerPodium(event.winners).map((row) => (
                                          <article
                                              key={row.prizePosition}
                                              className="rounded-2xl border border-amber-200 bg-white p-4"
                                          >
                                              <div className="text-amber-500">
                                                  <StoreIcon
                                                      name={
                                                          medals[
                                                              row.prizePosition -
                                                                  1
                                                          ]
                                                      }
                                                  />
                                              </div>
                                              <p className="mt-2 font-black text-slate-900">
                                                  Prize {row.prizePosition}:{" "}
                                                  {row.displayName}
                                              </p>
                                              <p className="mt-1 text-sm text-slate-500">
                                                  Leaderboard place #{row.rank}{" "}
                                                  · {amountLabel(row.amount)}
                                              </p>
                                          </article>
                                      ))
                                  ) : (
                                      <p className="text-slate-500 md:col-span-3">
                                          No prize threshold has been reached
                                          yet.
                                      </p>
                                  )}
                              </div>
                          </section>
                          <section className="mt-10 grid gap-6 lg:grid-cols-[1fr_.9fr]">
                              <article className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                                  <h2 className="mt-2 text-2xl font-black text-slate-900">
                                      Race to the threshold
                                  </h2>
                                  <p className="mt-4 whitespace-pre-line leading-7 text-slate-600">
                                      {event.description}
                                  </p>
                                  <ul className="mt-6 space-y-3 text-sm text-slate-700">
                                      <li>
                                          ✓ Your complete successfully paid
                                          amount counts.
                                      </li>
                                      <li>
                                          ✓ The first customer to reach each
                                          available target wins (FIFO).
                                      </li>
                                      <li>
                                          ✓ One customer holds one prize and can
                                          move to a vacant higher prize.
                                      </li>
                                      <li>
                                          ✓ Cancelled, returned, and refunded
                                          amounts are removed automatically.
                                      </li>
                                  </ul>
                              </article>
                              <article className="rounded-3xl bg-[#20143e] p-6 text-white shadow-sm sm:p-8">
                                  <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                                      Your standing
                                  </p>
                                  {event.myStanding ? (
                                      <>
                                          <div className="mt-4 flex items-end justify-between">
                                              <div>
                                                  <p className="text-5xl font-black">
                                                      {rankLabel(
                                                          event.myStanding.rank,
                                                      )}
                                                  </p>
                                                  <p className="mt-1 text-violet-200">
                                                      Your current place
                                                  </p>
                                              </div>
                                              <p className="text-xl font-bold">
                                                  {amountLabel(
                                                      event.myStanding.amount,
                                                  )}
                                              </p>
                                          </div>
                                          <div className="mt-7 h-3 overflow-hidden rounded-full bg-white/15">
                                              <div
                                                  className="h-full rounded-full bg-amber-300"
                                                  style={{
                                                      width: `${Math.min(progress.percent, 100)}%`,
                                                  }}
                                              />
                                          </div>
                                          <p className="mt-3 text-sm text-violet-100">
                                              {progress.label}
                                          </p>
                                          {event.myStanding.prizePosition && (
                                              <p className="mt-4 rounded-xl bg-emerald-400/20 p-3 font-bold text-emerald-200">
                                                  Currently holding Prize{" "}
                                                  {
                                                      event.myStanding
                                                          .prizePosition
                                                  }
                                              </p>
                                          )}
                                      </>
                                  ) : (
                                      <>
                                          <p className="mt-5 text-lg text-violet-100">
                                              Sign in and make a qualifying
                                              purchase to see your exact rank
                                              and progress—even outside the top
                                              10.
                                          </p>
                                          <Link
                                              to="/login"
                                              className="mt-6 inline-flex rounded-xl bg-amber-300 px-5 py-3 font-bold text-violet-950"
                                          >
                                              Sign in to compete
                                          </Link>
                                      </>
                                  )}
                              </article>
                          </section>
                          <section className="mt-10 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                              <div className="flex flex-wrap items-end justify-between gap-2">
                                  <div>
                                      <h2 className="mt-1 text-2xl font-black text-slate-900">
                                          Top 10 shoppers
                                      </h2>
                                  </div>
                                  <p className="text-sm text-slate-500">
                                      {event.showAmounts
                                          ? "Paid totals are visible"
                                          : "Paid totals are hidden by the organizer"}
                                  </p>
                              </div>
                              <div className="mt-6 overflow-x-auto">
                                  <table className="w-full min-w-[560px] text-left">
                                      <thead>
                                          <tr className="border-b text-xs uppercase tracking-wider text-slate-500">
                                              <th className="p-3">Place</th>
                                              <th className="p-3">Shopper</th>
                                              <th className="p-3">
                                                  Paid amount
                                              </th>
                                              <th className="p-3">Prize</th>
                                          </tr>
                                      </thead>
                                      <tbody>
                                          {event.leaderboard.length ? (
                                              event.leaderboard.map((row) => (
                                                  <tr
                                                      key={row.rank}
                                                      className="border-b border-slate-100"
                                                  >
                                                      <td className="p-3 text-lg font-black text-violet-700">
                                                          #{row.rank}
                                                      </td>
                                                      <td className="p-3 font-semibold text-slate-900">
                                                          {row.displayName}
                                                      </td>
                                                      <td className="p-3 text-slate-600">
                                                          {amountLabel(
                                                              row.amount,
                                                          )}
                                                      </td>
                                                      <td className="p-3">
                                                          {row.prizePosition ? (
                                                              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
                                                                  Prize{" "}
                                                                  {
                                                                      row.prizePosition
                                                                  }
                                                              </span>
                                                          ) : (
                                                              "—"
                                                          )}
                                                      </td>
                                                  </tr>
                                              ))
                                          ) : (
                                              <tr>
                                                  <td
                                                      colSpan="4"
                                                      className="p-8 text-center text-slate-500"
                                                  >
                                                      The leaderboard is waiting
                                                      for its first shopper.
                                                  </td>
                                              </tr>
                                          )}
                                      </tbody>
                                  </table>
                              </div>
                          </section>
                      </>
                  )}
              </div>
          </main>
          <StoreFooter />
      </div>
  );
}
