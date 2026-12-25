import { Doors } from "./Dashboards";

import type { trafficPlan } from "../../server/trafficPlan";
import { readReport, useReport } from "./AdminGrowth";

const loadPlan = (signal: AbortSignal): Promise<ReturnType<typeof trafficPlan>> => readReport("plan", signal);

export default function AdminPlan() {
  const report = useReport("Traffic plan", true, loadPlan);
  if (!report.data) return report.failed
    ? <button type="button" onClick={report.refresh}>Retry loading the traffic plan</button>
    : <p role="status">Loading the traffic plan…</p>;
  const { measured, compared, steps, plan } = report.data;
  return (
    <>
      {(["google", "bing", "chatgpt", "site"] as const).map((of) => <Doors key={of} of={of} />)}
      <section className="admin-card">
        <div className="panel-title"><h2>RemJobs and EzJobs</h2><span>Measured {measured}</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>What</th><th>RemJobs</th><th>EzJobs</th><th>What it means</th></tr></thead>
            <tbody>{compared.map(([what, rem, ez, means]) => <tr key={what}><td>{what}</td><td>{rem}</td><td><strong>{ez}</strong></td><td>{means}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="admin-card">
        <div className="panel-title"><h2>Who does what, and when</h2></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>When</th><th>What happens without you</th><th>You</th></tr></thead>
            <tbody>{plan.map(([when, me, you]) => <tr key={when}><td>{when}</td><td>{me}</td><td>{you}</td></tr>)}</tbody>
          </table>
        </div>
        <p>Drafts wait in <a href="#marketing">Marketing</a>. Launch dates are in <a href="#launches">Launches</a>. Nobody can promise a number of visitors. Every Monday compare the figures here with the live ones on <a href="#google">Google</a>, <a href="#bing">Bing</a> and <a href="#chatgpt">ChatGPT</a>.</p>
      </section>
      <section className="admin-card">
        <div className="panel-title"><h2>What worked for RemJobs, and where we are</h2><span>From his posts of 3 and 17 December</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>Step</th><th>EzJobs</th><th>Detail</th></tr></thead>
            <tbody>{steps.map(([step, state, ours]) => <tr key={step}><td>{step}</td><td><strong>{state}</strong></td><td>{ours}</td></tr>)}</tbody>
          </table>
        </div>
        <p>Read his account of <a href="https://x.com/punyakrit_22/status/2128503511067631983" target="_blank" rel="noreferrer">how ChatGPT found RemJobs</a> and <a href="https://x.com/punyakrit_22/status/2133641069476917752" target="_blank" rel="noreferrer">what changed after</a>.</p>
      </section>
    </>
  );
}
