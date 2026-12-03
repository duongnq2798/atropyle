/*
 * Facts the pages state as hashes, dates or numbers (spec §18, principle 3: no such value is typed by hand twice).
 * test/unit/facts.test.ts ties each one to its source of truth. They are literals: client code never imports
 * deployments/xlayer.json, which would put the whole file into the first load of every page (R16).
 */

/** The keccak of the policy netlist frozen on X Layer: what the proof line shows and /proof/ proves. */
export const POLICY_NETLIST_KECCAK = '0x70167214a030d2024e5b31d7be5f5664e5abad2d7d5323443abed76b776c3864';

/**
 * The day the contracts went live on X Layer mainnet: block 76567034, timestamp 1795336070 = 2026-11-22T08:27:50Z
 * (read from rpc.xlayer.tech on 24 Nov 2026). The test ties it to `factoryBlock`, so a redeploy breaks it.
 */
export const MAINNET_SINCE = '2026-11-22';

/** The AtropyleFactory on X Layer mainnet (`factory` of deployments/xlayer.json): the hero links it on OKLink. */
export const MAINNET_FACTORY = '0x7eCbBECA8F90A868A12aF48B766264bf9c87a651';

/** Seconds between keeper runs: the `atropyle-tick` pg_cron job in supabase/migrations. */
export const KEEPER_CADENCE_S = 60;

/**
 * What the owner of the home page's record (src/content/witness.json, the Drill 0xb8BF…F7bD) paid in X Layer network
 * fees for the whole rehearsal, in wei: its only two transactions, gasUsed × effectiveGasPrice from their receipts,
 * read from rpc.xlayer.tech (eth_getTransactionReceipt) on 3 Dec 2026, with l1Fee 0 on both:
 *   0xdccf6420…bad62 (the vault is made)    495,616 × 20,000,001 wei = 9,912,320,495,616 wei
 *   0x6c4def47…c8099 (the owner approves)    53,365 × 20,000,001 wei = 1,067,300,053,365 wei
 * In all 10,979,620,548,981 wei, about 0.000011 OKB. facts.test.ts holds the sum and the two hashes to the witness.
 */
export const DRILL_OWNER_FEE_WEI = 10_979_620_548_981n;
