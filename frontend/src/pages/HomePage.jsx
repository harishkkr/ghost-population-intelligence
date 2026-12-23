import React, { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowRight, Compass, Microscope, ShieldAlert, Sliders } from 'lucide-react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { ErrorState } from '../components/ui/StateBanner';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  { id: 'ch-1', label: '01 Hero & Observatory' },
  { id: 'ch-2', label: '02 Ghost Population Problem' },
  { id: 'ch-3', label: '03 Platform Capabilities' },
  { id: 'ch-4', label: '04 Scientific Insights' },
  { id: 'ch-5', label: '05 Field Collaboration' },
];

export default function HomePage() {
  const { scrollProgressRef } = useOutletContext();
  const { overview, rankingData, apiError } = useEcologicalData();
  const { isAuthenticated } = useAuth();

  const [activeIdx, setActiveIdx] = useState(0);
  const mainRef = useRef(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.075,
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: mainRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });

      CHAPTERS.forEach((ch, idx) => {
        const el = document.getElementById(ch.id);
        if (!el) return;

        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 45%',
          onEnter: () => setActiveIdx(idx),
          onEnterBack: () => setActiveIdx(idx),
        });

        const revealTarget = el.querySelector('.chapter-reveal');
        if (revealTarget) {
          gsap.fromTo(
            revealTarget,
            { opacity: 0, y: 36 },
            {
              opacity: 1,
              y: 0,
              duration: 0.85,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: el,
                start: 'top 80%',
                toggleActions: 'play none none reverse',
              },
            }
          );
        }
      });
    }, mainRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [scrollProgressRef]);

  const scrollToChapter = (id) => {
    const el = document.getElementById(id);
    if (el && lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.1 });
    }
  };

  const statusBreakdown = overview?.status_breakdown ?? {};
  const fitSummary = overview?.fit_summary ?? {};
  const waveSummary = overview?.wave_summary ?? [];
  const regionSummary = rankingData?.region_summary ?? [];

  return (
    <div ref={mainRef}>
      <aside className="chapter-rail ui-interactive" aria-label="Home Chapters">
        {CHAPTERS.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            title={ch.label}
            className={`rail-dot ${activeIdx === idx ? 'active' : ''}`}
            onClick={() => scrollToChapter(ch.id)}
          />
        ))}
      </aside>

      <main className="ui-overlay">
        {/* 1. HERO EXPERIENCE */}
        <section id="ch-1" className="chapter">
          <div className="chapter-reveal">
            <div className="chapter-index">01 · Ghost Population Intelligence</div>
            <h1 className="display-headline" style={{ maxWidth: '17ch' }}>
              The forest is alive, even when sensors go <em>silent</em>.
            </h1>
            <p className="story-copy">
              Ghost Population Intelligence is a biodiversity intelligence platform that separates true
              wildlife population decline from imperfect sensor detection (ψ vs. p) across 120
              monitoring sites, 10 indicator species, and 4 survey waves.
            </p>

            {apiError && (
              <div className="ui-interactive" style={{ marginBottom: '1rem', maxWidth: '58ch' }}>
                <ErrorState message={apiError} />
              </div>
            )}

            <div className="ui-interactive" style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
              {!isAuthenticated ? (
                <>
                  <Button to="/login" variant="primary">
                    Login <ArrowRight size={15} />
                  </Button>
                  <Button to="/signup" variant="secondary">
                    Sign Up
                  </Button>
                </>
              ) : (
                <Button to="/command-center" variant="primary">
                  Open Command Center <ArrowRight size={15} />
                </Button>
              )}
            </div>

            <div className="telemetry-strip ui-interactive">
              <div>
                <div className="telemetry-stat-val">120</div>
                <div className="telemetry-stat-lbl">Monitoring Sites</div>
              </div>
              <div>
                <div className="telemetry-stat-val">10</div>
                <div className="telemetry-stat-lbl">Indicator Species</div>
              </div>
              <div>
                <div className="telemetry-stat-val" style={{ color: 'var(--accent-emerald)' }}>
                  {fitSummary.mean_psi_posterior ? `${(fitSummary.mean_psi_posterior * 100).toFixed(1)}%` : '76.5%'}
                </div>
                <div className="telemetry-stat-lbl">Mean Posterior ψ</div>
              </div>
              <div>
                <div className="telemetry-stat-val" style={{ color: 'var(--accent-amber)' }}>
                  {statusBreakdown.ghost_candidate_low_detectability ?? 184}
                </div>
                <div className="telemetry-stat-lbl">Ghost Candidates (W3)</div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. THE GHOST POPULATION PROBLEM */}
        <section id="ch-2" className="chapter chapter-compact chapter-right">
          <div className="chapter-reveal">
            <div className="chapter-index">02 · The Ghost Population Problem</div>
            <h2 className="display-headline">
              Non-detection is <em>never</em> proof of extinction.
            </h2>
            <p className="story-copy">
              Between Wave W0 and W3, active survey effort dropped from 72.0% to 50.5% and 4,430
              zero-effort detector records went missing. Naive detection counts fell—yet our
              occupancy-detection model identifies {statusBreakdown.ghost_candidate_low_detectability ?? 184}{' '}
              undetected site-species pairs with posterior occupancy ψ_post ≥ 35%.
            </p>
            <div className="ui-interactive" style={{ display: 'flex', gap: '0.85rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <Button to="/bias-engine" variant="secondary">
                Inspect Detection Bias <ArrowRight size={14} />
              </Button>
            </div>
          </div>
        </section>

        {/* 3. PLATFORM CAPABILITIES */}
        <section id="ch-3" className="chapter chapter-compact">
          <div className="chapter-reveal">
            <div className="chapter-index">03 · Platform Capabilities</div>
            <h2 className="display-headline" style={{ maxWidth: '20ch' }}>
              Four engines, one <em>scientific</em> pipeline.
            </h2>
            <div className="kpi-grid ui-interactive" style={{ maxWidth: '1120px', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
              <Card eyebrow="01 · 3D Spatial" title="LiDAR Forest & Wildlife">
                <p className="kpi-note" style={{ marginBottom: '0.9rem', lineHeight: 1.55 }}>
                  Explore the 3D woodland, wildlife silhouettes, and trunk-mounted camera traps linked to real site telemetry.
                </p>
                <Button to="/observatory" variant="primary">Open Observatory</Button>
              </Card>

              <Card eyebrow="02 · Sensor Model" title="Detection Bias Engine">
                <p className="kpi-note" style={{ marginBottom: '0.9rem', lineHeight: 1.55 }}>
                  Quantify how active minutes, firmware F2, rain, noise, and obstruction alter detection probability p.
                </p>
                <Button to="/bias-engine" variant="secondary">View Covariates</Button>
              </Card>

              <Card eyebrow="03 · State Separation" title="ψ vs. p Decomposition">
                <p className="kpi-note" style={{ marginBottom: '0.9rem', lineHeight: 1.55 }}>
                  Separate ecological occupancy (ψ) from effective wave detectability across all 1,200 W0→W3 trajectories.
                </p>
                <Button to="/psi-vs-p" variant="secondary">Analyze ψ vs p</Button>
              </Card>

              <Card eyebrow="04 · Optimization" title="Field Audit Ranker">
                <p className="kpi-note" style={{ marginBottom: '0.9rem', lineHeight: 1.55 }}>
                  Solve exact 0-1 knapsack field verification under real audit budgets and conservation weights.
                </p>
                <Button to="/field-audit" variant="secondary">Plan Field Audit</Button>
              </Card>
            </div>
          </div>
        </section>

        {/* 4. FEATURED SCIENTIFIC INSIGHTS */}
        <section id="ch-4" className="chapter chapter-compact">
          <div className="chapter-reveal">
            <div className="chapter-index">04 · Featured Scientific Insights</div>
            <h2 className="display-headline" style={{ maxWidth: '22ch' }}>
              Verified findings from <em>52,898</em> observations.
            </h2>
            <div className="kpi-grid ui-interactive" style={{ maxWidth: '1100px', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
              <Card eyebrow="Wave W0 → W3 Shift">
                <div className="kpi-value" style={{ fontSize: '1.8rem', color: 'var(--accent-cyan)' }}>
                  {waveSummary.length >= 4
                    ? `${(waveSummary[0].mean_effective_wave_p * 100).toFixed(1)}% → ${(waveSummary[3].mean_effective_wave_p * 100).toFixed(1)}%`
                    : '93.6% → 84.9%'}
                </div>
                <p className="kpi-note" style={{ lineHeight: 1.55 }}>
                  Effective wave detection probability (eff p) declined across waves while modeled posterior occupancy rose from 72.8% to 77.7%.
                </p>
              </Card>

              <Card eyebrow="Regional Priority · NORTH">
                <div className="kpi-value" style={{ fontSize: '1.8rem', color: 'var(--accent-amber)' }}>
                  {regionSummary.find((r) => r.region === 'NORTH')?.total_ghost_candidates ?? 114} Ghost Candidates
                </div>
                <p className="kpi-note" style={{ lineHeight: 1.55 }}>
                  North holds the highest concentration of undetected high-occupancy candidates under 74.5% mean effective p in W3.
                </p>
              </Card>

              <Card eyebrow="Possible Local Loss Signal">
                <div className="kpi-value" style={{ fontSize: '1.8rem', color: 'var(--accent-rose)' }}>
                  {statusBreakdown.possible_local_loss_high_p ?? 128} Pairs
                </div>
                <p className="kpi-note" style={{ lineHeight: 1.55 }}>
                  Detected in W0 and undetected in W3 despite eff p ≥ 50%—prioritized for targeted field verification rather than assumed extinct.
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* 5. FINAL COLLABORATION CTA */}
        <section id="ch-5" className="chapter chapter-compact">
          <div className="chapter-reveal">
            <div className="chapter-index">05 · Field Verification & Collaboration</div>
            <h2 className="display-headline" style={{ maxWidth: '18ch' }}>
              Turn uncertainty into <em>targeted</em> field action.
            </h2>
            <p className="story-copy">
              Review the data-quality methodology, run budget-constrained site prioritization, or
              connect with the ecological monitoring team to supply CAL/BLIND site allocations.
            </p>
            <div className="ui-interactive" style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap' }}>
              <Button to="/field-audit" variant="primary">
                Launch Field Audit Ranker <ArrowRight size={15} />
              </Button>
              <Button to="/data-methodology" variant="secondary">
                <Microscope size={15} /> Data & Methodology
              </Button>
              <Button to="/contact" variant="secondary">
                <Compass size={15} /> Collaborate
              </Button>
            </div>
          </div>
        </section>
      </main>

      <div className="legend-pill-row">
        <span><i className="legend-dot" style={{ background: '#22d3ee' }} />LiDAR Forest & Scan</span>
        <span><i className="legend-dot" style={{ background: '#34d399' }} />Camera Traps & Active Wildlife</span>
        <span><i className="legend-dot" style={{ background: '#f5a623' }} />Ghost Candidate Signal</span>
      </div>
    </div>
  );
}
