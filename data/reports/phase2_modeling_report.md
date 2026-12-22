# Ghost Population Intelligence — Phase 2 Occupancy & Detection Report

- **Generated (UTC):** `2026-12-21T16:34:32.734452+00:00`
- **Label Isolation:** `STRICTLY_LABEL_FREE (reference_occupancy_isolated.csv not accessed)`
- **Optimizer Converged:** `True` (126 iterations)

## 1. Wave-Level Decomposition (Occupancy $\psi$ vs. Detection $p$)

| wave | units | naive_unit_detection_rate | mean_psi_prior | mean_psi_posterior | mean_effective_wave_p | mean_survey_p | mean_posterior_uncertainty_std | zero_observed_survey_units |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W0 | 1200 | 0.68 | 0.729 | 0.7279 | 0.936 | 0.2226 | 0.1033 | 0 |
| W1 | 1200 | 0.6808 | 0.747 | 0.7471 | 0.9098 | 0.1983 | 0.1165 | 0 |
| W2 | 1200 | 0.7142 | 0.8053 | 0.8058 | 0.8838 | 0.2044 | 0.1175 | 0 |
| W3 | 1200 | 0.6617 | 0.7767 | 0.7771 | 0.8489 | 0.1822 | 0.1423 | 0 |

## 2. W0 → W3 Ecological Status Breakdown (1,200 Site × Species Pairs)

- **`persisting_detected`:** 794
- **`ghost_candidate_low_detectability`:** 184
- **`possible_local_loss_high_p`:** 128
- **`likely_unoccupied_high_p`:** 70
- **`uncertain_non_detection`:** 24

## 3. Regional Verification Priority

| region | n_sites | total_audit_cost | total_verification_value | mean_value_per_cost | mean_psi_post_w3 | mean_delta_psi_post | mean_effective_p_w3 | total_ghost_candidates | total_possible_losses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NORTH | 40 | 119 | 184.063409 | 2.04790105 | 0.7473450775 | 0.0314680475 | 0.7448057625 | 114 | 36 |
| CENTRAL | 40 | 132 | 135.208549 | 1.312089925 | 0.7457251549999999 | -0.008913377499999993 | 0.8588119649999999 | 59 | 54 |
| SOUTH | 40 | 122 | 62.388613 | 0.660117675 | 0.8383483975000001 | 0.1250895475 | 0.9431233275 | 11 | 38 |

## 4. Top 10 Sites Selected Under Illustrative Budget = 40

| efficiency_rank | site_id | region | audit_cost | total_verification_value | value_per_cost | ghost_candidate_species_count | possible_loss_species_count |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | SITE-115 | NORTH | 1 | 6.318296 | 6.318296 | 6 | 0 |
| 2 | SITE-026 | NORTH | 1 | 5.523727 | 5.523727 | 4 | 1 |
| 3 | SITE-004 | NORTH | 1 | 5.042331 | 5.042331 | 3 | 1 |
| 4 | SITE-077 | NORTH | 1 | 4.952066 | 4.952066 | 4 | 0 |
| 5 | SITE-080 | CENTRAL | 1 | 4.593845 | 4.593845 | 3 | 0 |
| 6 | SITE-041 | CENTRAL | 1 | 4.460368 | 4.460368 | 3 | 0 |
| 7 | SITE-047 | NORTH | 2 | 8.712416 | 4.356208 | 6 | 1 |
| 8 | SITE-062 | NORTH | 1 | 4.176905 | 4.176905 | 2 | 1 |
| 9 | SITE-002 | NORTH | 1 | 3.921705 | 3.921705 | 3 | 0 |
| 10 | SITE-015 | NORTH | 2 | 7.33687 | 3.668435 | 4 | 1 |
