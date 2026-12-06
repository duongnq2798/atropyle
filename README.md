# Atropyle

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">
  <img src="docs/assets/hero-light.svg" alt="Atropyle. Not a promise. A circuit. The real policy circuit, 196 NAND gates and 3 latches in 39 layers, weaving in until its release pin opens." width="100%">
</picture>

[atropyle.xyz](https://atropyle.xyz/) · [Watch the film (2:45)](https://youtu.be/Yw0WbsHNSS4) · [Run the proof](https://atropyle.xyz/proof/) · [@atropyle on X](https://x.com/atropyle) · [简体中文](README.zh-CN.md)

**The chain never finds out that you died.**

Your daughter finds the address in your desk. On a block explorer, there it all is, to the last decimal. She can watch it for the rest of her life. She can never move it, because the only key went with you.

In 2020, [Chainalysis estimated](https://www.chainalysis.com/blog/bitcoin-market-march-2020/) that 3.75 million of the 18.27 million bitcoin mined were lost.

Self-custody gave us our keys and never wrote the last chapter. Atropyle writes it: an inheritance and wallet-recovery vault, live on X Layer mainnet since 22 November 2026. Miss enough check-ins, and anyone can sound an alarm that one check-in cancels. If the silence holds, your heirs receive what you left them. Lose your key, and if you allowed it, your guardians can steer everything to your new wallet.

Plans like this usually rest on someone's promise: a lawyer with your seed phrase, a company that must outlive you. This one rests on 199 gates on the TapeOut processor on X Layer: a circuit nobody can change, not even us. It decides when assets may leave, not who gets how much ([where the proof stops](#limits)). Anyone can move a vault forward, so your heirs never need us to still be here.

The circuit can only ever meet 67,108,864 cases. Don't take our word for a single one.

**Check it without a wallet:**

- Open the proof page, [https://atropyle.xyz/proof/](https://atropyle.xyz/proof/), and press "Run the proof". Your browser reads the policy circuit from X Layer and checks all 67,108,864 combinations of state and input. A vault page shows the same checks for one vault, for example the team's first Drill at [`/verify/#0x481F…f4b9`](https://atropyle.xyz/verify/#0x481F28748959036B48bc6779797228D74f15f4b9). It was created with the deployment on 22 November 2026 to take a vault from its first check-in to its release, with no assets attached, and the keeper released it on 25 November. Its record stays readable for anyone.
- Or run one command, read-only:

  ```bash
  npx -y atropyle@0.2.0 verify
  ```

  It needs Node.js 20 or newer, and neither Foundry nor the contract build. From a checkout of this repository, it needs Node.js 24 and still no Foundry. Run `npm ci && npm run build && npm run build -w packages/mcp && npm run build -w packages/cli`, then `node packages/cli/dist/bin.js verify`.

## What it does

An Atropyle vault is not a safe. It is a standing instruction for the day you can no longer sign: who receives your tokens and NFTs, in what shares, on what conditions. Your assets never move into it. They stay in your own wallet, yours to use, move or sell, and the vault holds only an approval for each one, which you can revoke with any wallet. The circuit decides when, if ever, it may use them.

- **Check-ins.** The owner chooses a period (at least 1 day) and a threshold of 1 to 15 missed periods. Any transaction the owner signs to the vault counts as a check-in.
- **Alarm and window.** Once the owner has missed the threshold, anyone can raise the alarm. The alarm opens a window of at least 3 days. One check-in from the owner during the window cancels it, and nothing moves.
- **Heirs.** Up to 5 heirs with shares in basis points that add up to 100%, and up to 20 assets (ERC-20, ERC-721, ERC-1155). Once the vault is released after the window, each ERC-20 is split by the shares, and each NFT goes to the heir it names.
- **Guardians.** Up to 5 guardians, of whom `k` must agree. With `k` at least 1, heirs receive the assets after the window only if `k` guardians confirmed the death, or if the owner has been silent for 15 periods. With `k` = 0 the window alone is enough.
- **Recovery (optional).** If the owner turns it on, `k` guardians who vote for the same new wallet start a recovery window. If the owner does not check in before it ends, everything goes to that wallet, which is meant for the owner's new wallet after a lost key.
- **Drill.** A free practice vault with timings in seconds (60 seconds at least), which runs the same circuit and expires after 7 days.

## What decides it

The policy circuit `AtropylePolicy v1` (circuit 3 on the TapeOut processor `ATRO`, 199 gates) decides every lifecycle transition of a vault, and so every release of its assets. [`AtropyleVault.sol`](contracts/src/AtropyleVault.sol) builds the 23 input bits from its storage and the block time (missed periods, threshold, guardian votes, `k`, "the owner signed this", "the window is over"), calls `step(policyId, state, inputs)` on the processor, and applies the next state and the alarm, cancel and release flags it returns. That call is the only code path that writes the vault's lifecycle state (`state` in the contract), and the vault reverts if the circuit answers with a state that does not exist. There are five states: Active, Grace (the inheritance alarm), Recovery, ReleasedInherit and ReleasedRecover. Released is final.

The Solidity code decides the rest. It checks who may call what and validates the configuration ([`VaultConfig.sol`](contracts/src/vault/VaultConfig.sol)), and once the circuit has released, [`VaultDistribution.sol`](contracts/src/vault/VaultDistribution.sol) decides who gets how much: each ERC-20 split by the heirs' basis points (the last heir gets the rounding remainder), each NFT to its heir, or everything to the recovery wallet. That part is covered by the Foundry tests in [`contracts/test/`](contracts/test), not by `verify`.

The vault implementation has no admin, no pause, no upgrade, no `delegatecall` and no `selfdestruct`; each vault is a minimal proxy (EIP-1167) of that one fixed implementation. The processor's circuits code sits behind a beacon that has no owner, so nobody can upgrade it either.

## Why a circuit, not Solidity

Five states and a few rules would fit in a few dozen lines of Solidity. Your heirs would then have to trust that we wrote them right and tested the cases that matter, on a day when you are no longer there to explain them. We put the rules in a circuit for three reasons.

1. **The rules are a public object, not a private function.** `AtropylePolicy v1` is circuit 3 on the processor `ATRO`, frozen behind a beacon with no owner. Anyone can ask it the exact question a vault asks: `step(3, state, inputs)` on [`0x523d…4A05`](https://www.oklink.com/xlayer/address/0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05) is a `view` call ([`ICPU.sol`](contracts/src/interfaces/ICPU.sol)), open to any contract, wallet or script. The rule your family depends on has an address and a hash of its own.
2. **It is small enough to check completely.** Tests cover the cases someone thought to write. The circuit has 3 state bits and 23 input bits, so it can only ever meet 2^26 = 67,108,864 cases, and `verify` runs every one of them, from a terminal or in a browser tab. The proof covers every rule that decides when a vault releases and whether it goes to the heirs or to the recovery wallet, checked over its whole input space, at the bytes deployed on X Layer. Then the processor itself answers 64 sampled cases by `eth_call`, and each answer must match ([Verify it yourself](#verify-it-yourself)).
3. **It keeps "when" apart from "who gets what".** The frozen, proven part answers one question: may the assets leave now, and toward whom? Solidity answers the arithmetic: how each ERC-20 splits by basis points and which NFT goes to which heir, covered by the Foundry tests. Each part is checked by the tool that fits it, and [Limits](#limits) shows where one stops and the other starts.

**What "state" means in the code.** [`AtropyleVault.sol`](contracts/src/AtropyleVault.sol#L11) says "Every state change is decided by the frozen AtropylePolicy circuit through step()". The state it means is the vault's lifecycle state, the `state` variable: Active, Grace, Recovery and the two released states. The owner's configuration (heirs, guardians, timing and assets) is ordinary storage that only the owner writes and [`VaultConfig.sol`](contracts/src/vault/VaultConfig.sol) validates. Every one of those writes also counts as a check-in, so it still passes through `step()` before it returns ([`setHeirs` to `setAssets`](contracts/src/AtropyleVault.sol#L125-L164)).

## Verify it yourself

`atropyle verify` and the proof page run the same SDK code ([`packages/sdk/src/verify/`](packages/sdk/src/verify)). Every read is pinned to one block and sent to two independent RPC operators: the deployment lists `rpc.xlayer.tech` and `xlayerrpc.okx.com` as one operator and `xlayer.drpc.org` as the other. If they answer differently, verify stops with `RPC_DISAGREEMENT`. With one operator only, it says so with a `SINGLE_RPC` warning. It checks that:

- the factory's `cpu()` and `policyId()` equal [`deployments/xlayer.json`](deployments/xlayer.json);
- the processor is a TapeOut processor named `Atropyle` / `ATRO`, its circuits beacon is the recorded one and is frozen (its `owner()` is the zero address), and its transistors contract is paired with it;
- the policy circuit has 23 inputs, 3 outputs and 3 state bits, and its references point to `KofN5` and `Ge4` on the same processor, with the recorded circuit ids;
- the keccak256 of each of the three netlists equals the bytes built from the source in [`circuits/`](circuits), and the hash recorded in the deployment file;
- the compiled netlists hold properties P1 to P8 on all 2^26 = 67,108,864 combinations of state and input (8 state codes × 2^23 inputs), and the compiled gate count equals the processor's `circuitInfo`;
- the processor itself answers like the local simulator (P9): 64 (state, input) vectors derived from a seed go through the processor's `step()` by `eth_call`, at the same block on every operator, and every answer must match. The seed is printed, and `--p9-seed` reruns it;
- on X Layer, the keccak256 of the runtime code of the processor proxy and of its implementation equal the hashes pinned in the SDK ([`packages/sdk/src/verify/pins.ts`](packages/sdk/src/verify/pins.ts)).

The properties, from the policy spec the MCP server serves as `atropyle://policy/spec`:

| #   | Property                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | A released vault keeps its state and outputs nothing.                                                                                                                                   |
| P2  | A check-in by the owner always brings a vault that is not released back to Active.                                                                                                      |
| P3  | A vault releases to its heirs only from Grace, after the window, in a transaction the owner did not sign, with `k` guardian confirmations or 15 silent periods, and no recovery quorum. |
| P4  | A vault releases to the recovery wallet only from Recovery, after the window, in a transaction the owner did not sign, with `k` votes (`k` at least 1) for that wallet.                 |
| P5  | From Active, the inheritance alarm starts only after missed check-ins, and the recovery alarm only after a recovery quorum, never in the transaction of a check-in.                     |
| P6  | A vault that is not released never reaches an undefined state.                                                                                                                          |
| P7  | The alarm, cancel and release flags follow the output table of the spec.                                                                                                                |
| P8  | The circuit answers exactly like the TypeScript reference model, on every combination.                                                                                                  |

`atropyle verify --vault <address>` also checks one vault: the factory created it, its code is the minimal proxy (EIP-1167) of the factory's implementation, it is bound to the same factory, processor and policy, the implementation's code hash equals the recorded one, and the netlists of its processor at that block are the ones just proven.

What verify does not check: plain `verify` covers the circuit and the processor only. With `--vault`, it also compares the implementation's code hash with the hash in the deployment file, not with a build of `contracts/src`. `atropyle doctor` compares the factory's implementation and treasury, and that code hash, with the deployment file, and checks that each recorded fee token has a fee. Nothing compares the code of the factory or of the implementation with the source until it is verified on OKLink (still to do), and verify does not cover the Solidity distribution code.

Results recorded in [`docs/deployments.md`](docs/deployments.md) at block 76567369: P1-P8 hold on all 67,108,864 combinations, the three netlists match the source, the beacon is frozen and the two RPC operators agree. A run of `node packages/cli/dist/bin.js verify` from a checkout at block 76826189 (25 November 2026, 08:27 UTC) gave the same result, with no issue and no warning. With P9, a run at block 76844404 (25 November 2026, 13:30 UTC) gave the same again, and `step()` matched the simulator on all 64 vectors of seed 1024806469244010215 at both operators, with the processor's code equal to its pins.

## Watch the circuit decide

The proof covers every case the circuit can ever meet. The Decision X-ray shows one case it met on mainnet. Open [`/verify/#tx=0x1670…5357`](https://atropyle.xyz/verify/#tx=0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357): the keeper's `distribute` call to a Drill vault in block 77,144,967 (29 November 2026, 01:00 UTC). The page reads the transaction's trace, finds the `step()` call the vault made to `ATRO`, and lights the netlist the home page draws depth by depth with the exact 23 input bits the processor received. It got them as the input bytes `0x250040`, little-endian (the word `0x400025`): 5 missed periods against a threshold of 2, `k` = 0, not signed by the owner, window over. `ATRO` answered Grace to ReleasedInherit with the release flag, in 609,057 gas. Your browser recomputes the answer from the on-chain netlist, and X Layer, asked again, agrees.

Trace from dRPC, confirmed by OKX through state and eth_call. `rpc.xlayer.tech` does not serve `debug_traceTransaction`, so the trace comes from `xlayer.drpc.org`. Three checks then use other reads than the trace: the vault's state at block 77,144,966, read through OKX, rebuilt into the same 23 bits; the same `step()` sent by `eth_call` at that block to both verification operators, OKX and dRPC; and the `Released` and `StateChanged` events of the receipt. If another transaction in the same block touched the vault first, the page says so and takes the inputs from the trace alone. Each "decided" row in a vault's history opens the X-ray of its transaction. The X-ray shows the circuit's decision; who receives how much is the Solidity distribution code ([Limits](#limits)).

Agents get the same report as JSON from the CLI command `atropyle explain-tx <hash>` and the MCP tool `atropyle_explain_decision`, both built on `traceDecision` in the SDK. Both ship in the 0.2.0 packages on npm:

```bash
npx -y atropyle@0.2.0 explain-tx 0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357
```

## Try to break it

A proof that always says yes would prove nothing. So break the circuit yourself and watch the proof catch it.

Open [`/proof/#sabotage=122,stuck1`](https://atropyle.xyz/proof/#sabotage=122,stuck1). Your browser takes a copy of `AtropylePolicy v1`, ties gate 122 to 1 and runs the proof again on the copy, in a worker. The first counterexample appears within milliseconds, and the page says what it means in one sentence: "With this gate broken, your heir could claim while you are still checking in." That case breaks P3: the copy releases to the heirs from Grace in a transaction the owner signed. The wires of that case light up from the broken gate to the outputs, and the scan of all 67,108,864 combinations, a few seconds long, finds 12,722,176 failing cases and turns every dot of the 1024×1024 map that holds one red. Reset turns it green again. Right above the button the page says what you are breaking: "a local copy in your browser; the deployed circuit cannot change (beacon frozen)".

Pick any of the 196 NAND gates (the other 3 of the circuit's 199 gates are its state latches) from the drawing or from a list that works with the keyboard alone, and break it one of four ways: stuck at 0, stuck at 1, one input wired to another signal, or AND instead of NAND. When the copy still answers like the policy on every combination, the page says so: [`#sabotage=142,stuck1`](https://atropyle.xyz/proof/#sabotage=142,stuck1) ends with "This break changes nothing; the proof still holds."

The mutation score, all 784 single-gate breaks, from [`circuits/test/mutation-score.md`](circuits/test/mutation-score.md):

| Break               | Mutations |  Caught | Redundant | Caught with a reachable case |
| ------------------- | --------: | ------: | --------: | ---------------------------: |
| Stuck at 0          |       196 |     196 |         0 |                          196 |
| Stuck at 1          |       196 |     193 |         3 |                          188 |
| Input `a` rewired   |       196 |     158 |        38 |                          150 |
| AND instead of NAND |       196 |     196 |         0 |                          196 |
| **All**             |   **784** | **743** |    **41** |                      **730** |

- **Caught** means a combination of state and inputs where the copy breaks one of P1 to P8. The test checks each counterexample by stepping the broken copy and comparing it with the reference model.
- **Redundant** means the copy gives the same next state and outputs as the policy on all 67,108,864 combinations, so P1 to P8 still hold. No gate is redundant: every gate is caught when stuck at 0 and when it computes AND. The three stuck-at-1 breaks that change nothing are on gates 142, 148 and 168.
- **The rewire** moves input `a` to the nearest earlier signal that is not a constant and does not already feed the gate. A different target gives different numbers.
- **By property.** Each caught break is counted under the property its story names: P1 10, P2 7, P3 335, P4 60, P5 71, P6 2, P7 102 and P8 156.
- **Reachable cases.** A case is reachable when a deployed vault can ask the circuit it, by the rules of the vault contract: the vault is not released (`poke` and `distribute` return before the circuit, and every other call reverts), the threshold is 1 to 15 and `k` at most 5, an owner-signed step comes with idle 0 and no votes, recovery needs `k` above 0, an Active vault has no finished window, and a Grace vault that is not checking in is at least at its threshold. For 730 of the 743, the counterexample shown is reachable: the seed blocks hold a reachable case for every break that has one anywhere in the 67,108,864 combinations. The other 13 fail only on cases no deployed vault asks: stuck at 1 on gates 121, 133, 141, 147 and 165, and rewired on gates 121, 129, 133, 141, 144, 147, 150 and 165. The page says so under each of them.

The table has one row per gate, with the property and the story of each break. `firstViolation`, `mutate` and `storyOf` in [`@atropyle/circuits`](circuits/README.md#try-to-break-it) do the same from code. They ship in `@atropyle/circuits` 0.2.0 on npm. `npm test -w circuits` rebuilds the score and fails if the table changes.

## Inherit TapeOut assets

What you build on TapeOut can outlive you too. A circuit you tape out is an NFT of its processor, and it owns an ERC-6551 container that can hold tokens and a whole DeWEB site. Whoever holds the circuit NFT controls the container (ERC-6551), and so everything in it.

An Atropyle vault covers a circuit NFT like any other ERC-721: `--asset erc721:<processor>:<circuit id>` in `plan init`, or `{ "kind": "erc721", "token": "<processor>", "id": "<circuit id>" }` in a plan file. The NFT stays in your wallet, and you keep full control of the container and its site; the vault holds an approval for that one token. After a release, the heir receives the circuit NFT, and with it the container, its balances and the site inside.

To see what a circuit carries before you plan for it, read it by its DeWEB name, its gateway URL or `<processor>:<circuit id>`:

```bash
npx -y atropyle@0.2.0 inspect-tapeout 1.2.396.tape
```

It prints who holds the circuit NFT, its container and the container's `owner()`, the site's files (size and SHA-256), whether the name is live and paid, and the container's balances. Every read is pinned to one block and must agree across both RPC operators, as in `verify`; file paths and token names are chain text, printed apart as data. The MCP tool `atropyle_inspect_tapeout_asset` returns the same as JSON, and `readTapeoutAsset` in `@atropyle/sdk/tapeout` does it from code. All three ship in the 0.2.0 packages on npm ([`packages/cli/README.md`](packages/cli/README.md#inspect-tapeout)).

Atropyle's own site is passed on this way. Its on-chain copy is circuit #4 on `ATRO`, [`4.2.440.tape`](https://4-2-440.tapekit.org/) (in the OKX App browser: [`4-2-440-open.tapekit.org`](https://4-2-440-open.tapekit.org/)), and the showcase vault [`0x1E21…dF56`](https://atropyle.xyz/vault/#0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56) will hand that circuit NFT to an heir if the maintainer goes silent. Until then the NFT stays in the maintainer's wallet; the vault holds an approval for it. `inspect-tapeout 4.2.440.tape` reads all of it from the chain ([`docs/deployments.md`](docs/deployments.md#deweb-site)).

## Agents that never sign

An heir should not have to refresh a web page for months to learn that a parent is gone. An agent can wait for them, and it never needs their key to do it.

Three agents can share one estate, each with its own Agent Skill and the same MCP server:

| Agent        | Skill                                                         | What it does                                                                                                                                        |
| ------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The owner's  | [`atropyle-estate-planning`](skills/atropyle-estate-planning) | Plans heirs, guardians and timing, runs a Drill first, then prepares the vault and every check-in                                                   |
| A guardian's | [`atropyle-guardian`](skills/atropyle-guardian)               | Runs `verify --vault` before anything else, then prepares an attestation or a recovery vote only after the guardian confirms by phone or in person  |
| An heir's    | [`atropyle-heir`](skills/atropyle-heir)                       | Watches the vault, verifies it, explains the release with the circuit's own inputs, then prepares `distribute`, which anyone may call, for the heir |

None of them holds a key. The MCP server and the CLI have no code that signs or sends: every write ends as an unsigned transaction with a signing link, and the person signs in their own wallet.

The heir's agent waits with `atropyle_watch_vault` (CLI: `atropyle watch`). It polls the latest block every few seconds and reads only the new blocks' logs, so a wait costs one or two RPC calls a poll; deadlines come from the vault's timeline and cost none. It returns on the vault's next event, on a deadline that passes, or at a timeout of up to 10 minutes. Each state change comes with its transaction, ready for `atropyle_explain_decision`, and `resume.fromBlock` lets the next watch start exactly where the last one stopped.

[`packages/mcp/test/integration/watch.test.ts`](packages/mcp/test/integration/watch.test.ts) runs this story on a local devnet in CI: the owner creates a Drill and checks in, and the heir's watch sees the check-in, the alarm deadline passing with no transaction, the alarm and the release. `atropyle_explain_decision` then confirms the release four ways, and `atropyle_prepare_action` prepares `distribute` for the heir. Transactions in that test come only from unlocked anvil accounts.

`watch` and `atropyle_watch_vault` ship in the 0.2.0 packages on npm:

```bash
npx -y atropyle@0.2.0 watch <vault> --timeout 5m
```

## Deployed contracts

X Layer mainnet, chain 196, from [`deployments/xlayer.json`](deployments/xlayer.json). Deployed on 22 November 2026 between blocks 76566929 and 76567053 (08:26 to 08:28 UTC); the transactions are in [`docs/deployments.md`](docs/deployments.md).

| Contract                                | Address                                                                                                                          |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `AtropyleFactory` (from block 76567034) | [`0x7eCbBECA8F90A868A12aF48B766264bf9c87a651`](https://www.oklink.com/xlayer/address/0x7eCbBECA8F90A868A12aF48B766264bf9c87a651) |
| `AtropyleVault` implementation          | [`0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881`](https://www.oklink.com/xlayer/address/0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881) |
| TapeOut processor `ATRO`                | [`0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05`](https://www.oklink.com/xlayer/address/0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05) |
| Circuits beacon (frozen)                | [`0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C`](https://www.oklink.com/xlayer/address/0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C) |
| TapeOut factory                         | [`0x1f09DAeFA827f02CBb40967cc91b259763760761`](https://www.oklink.com/xlayer/address/0x1f09DAeFA827f02CBb40967cc91b259763760761) |
| Treasury                                | [`0x990221559B7EB3516204dc73535d6581391cFAa4`](https://www.oklink.com/xlayer/address/0x990221559B7EB3516204dc73535d6581391cFAa4) |
| Fee token USDT0                         | [`0x779Ded0c9e1022225f8E0630b35a9b54bE713736`](https://www.oklink.com/xlayer/address/0x779Ded0c9e1022225f8E0630b35a9b54bE713736) |
| Fee token USDC                          | [`0xB6CEceAB302E2E4948951eE7843FC24E92933061`](https://www.oklink.com/xlayer/address/0xB6CEceAB302E2E4948951eE7843FC24E92933061) |
| Fee token USDG                          | [`0x4ae46a509F6b1D9056937BA4500cb143933D2dc8`](https://www.oklink.com/xlayer/address/0x4ae46a509F6b1D9056937BA4500cb143933D2dc8) |

Circuits on `ATRO`: `KofN5` is id 1, `Ge4` is id 2 and `AtropylePolicy v1` is id 3. The netlist hashes and the implementation's code hash are in [`deployments/xlayer.json`](deployments/xlayer.json).

## Fees

- **Drill: free.** No Atropyle fee; you pay only X Layer gas, in OKB.
- **Paid vault:** 1.99 while the factory has created fewer than 100 paid vaults, then 9.90, in USDT0, USDC or USDG (each has 6 decimals, so 1,990,000 or 9,900,000 base units). The fee goes straight to the treasury in the `createVault` transaction ([`AtropyleFactory.sol`](contracts/src/AtropyleFactory.sol)). Both levels are fixed at deployment, and nobody can change them.

## Packages

| Package                                                       | What it is                                                                                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`@atropyle/circuits`](circuits)                              | The policy circuit, a 32-lane bitsliced simulator, the reference model and the exhaustive P1-P8 check (`verifyPolicy`)                                       |
| [`@atropyle/sdk`](packages/sdk)                               | TypeScript SDK: read a vault at one block, predict its timeline with the on-chain netlist, prepare and simulate transactions, verify                         |
| [`@atropyle/mcp`](packages/mcp)                               | MCP server (stdio) with ten tools: reads, a vault watch, simulations, verify, decision traces, TapeOut assets and unsigned transactions. It never signs      |
| [`atropyle`](packages/cli)                                    | The CLI: `verify`, `explain-tx`, `inspect-tapeout`, `status`, `watch`, `vaults`, `simulate`, `plan`, `prepare`, `doctor` and `mcp`, with `--json` for agents |
| [`atropyle-estate-planning`](skills/atropyle-estate-planning) | Agent Skill: plan heirs, guardians and timing, run a Drill, create a vault and check in                                                                      |
| [`atropyle-guardian`](skills/atropyle-guardian)               | Agent Skill: verify a vault, then attest, vote for recovery or claim                                                                                         |
| [`atropyle-heir`](skills/atropyle-heir)                       | Agent Skill: watch a vault, verify it, explain the release and prepare `distribute`                                                                          |
| [Claude Code plugin](.claude-plugin)                          | The three skills and the MCP server                                                                                                                          |

None of them asks for a private key: they prepare transactions, and you sign in your own wallet. The four packages are on npm at version 0.2.0: [`@atropyle/circuits`](https://www.npmjs.com/package/@atropyle/circuits), [`@atropyle/sdk`](https://www.npmjs.com/package/@atropyle/sdk), [`@atropyle/mcp`](https://www.npmjs.com/package/@atropyle/mcp) and [`atropyle`](https://www.npmjs.com/package/atropyle). The three skills and the Claude Code plugin, at 0.2.0 too, install from this repository.

```bash
npm install @atropyle/sdk viem                         # the SDK, in your project
claude mcp add atropyle -- npx -y @atropyle/mcp@0.2.0  # the MCP server, in Claude Code
npx -y atropyle@0.2.0 verify                           # the CLI, read-only
```

In Claude Code, `/plugin marketplace add duongnq2798/atropyle` and then `/plugin install atropyle@atropyle` add both skills and the MCP server. [`examples/agent-mcp-client`](examples/agent-mcp-client) has the configs for Claude Desktop and Cursor.

The OKX Agentic Wallet hand-off (`--format okx`) is described in [`packages/cli/README.md`](packages/cli/README.md).

## Build log

Key milestones, with the dates of their commits in `git log` (UTC+7):

- **18 Nov 2026.** Design spec. The policy circuit, with the exhaustive P1-P8 proof (`84f02ad`).
- **19 Nov.** Contracts: the vault, the factory, the tape-out flow and fork tests against the real TapeOut contracts (PR #1).
- **20 Nov.** The SDK with quorum reads and `verifyPolicy` (PR #2). The MCP server, the CLI, the two Agent Skills and the Claude Code plugin (PR #3).
- **21 Nov.** The web app with the in-browser proof (PR #4), and the one-command mainnet deploy (`63bb747`).
- **22 Nov.** Mainnet deployment (blocks 76566929 to 76567053), recorded in `deployments/xlayer.json` (PR #7).
- **23 Nov.** The backend: email alerts and the keeper (PR #9).
- **25 Nov.** The web app v2 on Next.js (PR #10). The Vercel production target for https://atropyle.xyz/ (`72b09a4`) and the packages made ready for npm 0.1.0 (`c9e67cd`).
- **26 Nov.** The first npm release: `@atropyle/circuits`, `@atropyle/sdk`, `@atropyle/mcp` and the CLI `atropyle`, all at 0.1.0, built from `f6de83f` (PR #25).
- **27 Nov.** The flows of the web app v2: the create wizard, signing in your own wallet, the vault page for the owner, heirs and guardians, and the proof of one vault at `/verify/` (PR #29).
- **28 Nov.** The web app v2 goes live at https://atropyle.xyz/, with the in-browser proof at [`/proof/`](https://atropyle.xyz/proof/) (PRs #31 and #32). The project's own account on X, [@atropyle](https://x.com/atropyle), links to the site.
- **29 Nov.** The first heir paid on mainnet: a team Drill holding 1.1 USDT0, released by the keeper and paid to an heir outside the team 5 minutes 31 seconds after it was created, with no one pressing a button ([Traction](#traction)).
- **3 Dec.** The second npm release, 0.2.0: `watch` and `atropyle_watch_vault` for heirs' agents, `explain-tx`, `inspect-tapeout`, the circuit's mutation tools and reads that wait out the public RPCs' rate limit.
- **6 Dec.** The first vault outside the team: a Drill created from a terminal paid its heir 0.001 WOKB 6 minutes 3 seconds after it was created ([Traction](#traction)).

## Traction

On 29 November 2026, an heir was paid on X Layer mainnet, and nobody pressed a button.

A team wallet, [`0x8397…Cee0`](https://www.oklink.com/xlayer/address/0x8397ACB429B1461E8f1A2e9F03a127a90c3CCee0), created the Drill vault [`0xb8BF…F7bD`](https://www.oklink.com/xlayer/address/0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD): check-ins every 60 seconds, an alarm after 2 missed, a window of 120 seconds, one heir at 100%, no guardians, and USDT0 as its one asset. The owner approved exactly 1.1 USDT0 and then went silent. The keeper did the rest:

| Time (UTC) | What happened                                                                                                    | Transaction                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 00:54:32   | The owner creates the Drill (block 77144636)                                                                     | [`createVault`](https://www.oklink.com/xlayer/tx/0xdccf6420f167500a48f5925720b9eea8206b0b29a30a41375ecb3b1501bbad62) |
| 00:54:47   | The owner approves the vault for 1,100,000 base units of USDT0 (1.1 USDT0): its last signature                   | [`approve`](https://www.oklink.com/xlayer/tx/0x6c4def47b83de3eba5f4bdc471f10d28af4889852b4bee446ce31386a8cc8099)     |
| 00:57:03   | Two check-ins missed: the keeper raises the alarm (block 77144787)                                               | [`poke`](https://www.oklink.com/xlayer/tx/0xc9685d60a00986b62cd2916187e70233a0f7c1175ce5cbb2a4e85ded00454bcc)        |
| 01:00:03   | The window ends in silence: the keeper releases the vault and pays the heir, in one transaction (block 77144967) | [`distribute`](https://www.oklink.com/xlayer/tx/0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357)  |

From the owner's first signature to the heir's payment: 5 minutes 31 seconds. The heir, [`0xe6eE…C5ba`](https://www.oklink.com/xlayer/address/0xe6eE8d62d1f682B3D556726991Be26A699EbC5ba), is a wallet outside the team. It holds the 1.1 USDT0 and has never signed a transaction (nonce 0). The vault's `state()` is 5, released to its heirs. Anyone can replay its checks at [`/verify/`](https://atropyle.xyz/verify/#0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD).

Read with the SDK's `counters()` at block 77145246 (29 November 2026, 01:04:42 UTC):

| Metric                  | Value | How it was read                                                            |
| ----------------------- | ----- | -------------------------------------------------------------------------- |
| Vaults created          | 2     | The factory's nonce (3) minus one, which matches the factory's vault index |
| Released                | 2     | Both vaults read, both in a released state                                 |
| Paid vaults             | 0     | `paidCount()` of the factory                                               |
| Vaults outside the team | 0     | Both are team Drills, counted as team vaults                               |

The first two vaults are the team's own Drills. The first, [`0x481F…f4b9`](https://www.oklink.com/xlayer/address/0x481F28748959036B48bc6779797228D74f15f4b9), was created by the deployer during the deployment (block 76567050), with no assets attached, and the keeper released it on 25 November 2026 (block 76851568, 15:30:04 UTC). The second is the Drill above, the first to pay an heir.

On 6 December 2026, the first vault outside the team paid its heir. An owner outside the team, [`0x4961…5B75`](https://www.oklink.com/xlayer/address/0x49616133B89E415BC3EFE5a375ae2c437E795B75), created the Drill vault [`0x8f30…f662`](https://www.oklink.com/xlayer/address/0x8f3012BD17E4FB46E41b08A04629232C2538f662) from a terminal, with the CLI and no web app: one heir at 100% and WOKB as its one asset. Then the owner went silent:

| Time (UTC) | What happened                                                               | Transaction                                                                                                          |
| ---------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 17:52:00   | The owner creates the Drill (block 77810484)                                | [`createVault`](https://www.oklink.com/xlayer/tx/0x536ac7443c5456e511bc9bf4aa9b725caf159feb9469ccea7586dbb16de0ae99) |
| 17:55:04   | Two check-ins missed: the keeper raises the alarm (block 77810668)          | [`poke`](https://www.oklink.com/xlayer/tx/0xcb2ed9b0b032502d8414f89095ada7f3b54820311d798f83eb09852778b6a8a3)        |
| 17:58:03   | The keeper releases the vault and pays the heir 0.001 WOKB (block 77810847) | [`distribute`](https://www.oklink.com/xlayer/tx/0x1af3e0df2aa33f9ee8c1bb13afa86fe7a0ad9e2b1eddccdfbea053849d5a8c73)  |

From the vault's creation to the heir's payment: 6 minutes 3 seconds. Neither the owner nor the heir, [`0x45c5…1634`](https://www.oklink.com/xlayer/address/0x45c51c003f747cb283afaFfae37387995d431634), is in [`deployments/team.json`](deployments/team.json). Anyone can replay its checks at [`/verify/`](https://atropyle.xyz/verify/#0x8f3012BD17E4FB46E41b08A04629232C2538f662).

`npm run daily:check` at block 77811620 (6 December 2026, 18:10 UTC): 4 vaults, 1 of them outside the team.

The deployer, the treasury, the keeper and the Drill owner are team wallets, listed with a public source for each in [`deployments/team.json`](deployments/team.json). The keeper [`0x2b1b…2628`](https://www.oklink.com/xlayer/address/0x2b1b3E6b62E9798fF5aC6470A341edFb3d882628) is the wallet of the backend in [`apps/backend`](apps/backend), which runs every minute and pays the gas of `poke()` and `distribute()` for any vault whose time has come. The SDK's `counters()` and `npm run daily:check` count a vault as a team vault when its owner is in that file, so the team's own Drills never count as user vaults.

## Limits

- **Not audited.** Every page of the site says so in its footer: "Atropyle is beta software and has not been audited. Practise with a Drill or small amounts first." Run a Drill before you give a vault rights over real assets. Slither and `forge lint` run in CI, and every finding they report is triaged in [`docs/security/static-analysis.md`](docs/security/static-analysis.md): none can lose or lock funds.
- **Immutable contracts.** No admin, no pause, no upgrade. A bug in the deployed contracts cannot be patched; see [`SECURITY.md`](SECURITY.md).
- **Native OKB is not covered.** A vault covers ERC-20, ERC-721 and ERC-1155 tokens through approvals ([`VaultConfig.sol`](contracts/src/vault/VaultConfig.sol)). Wrap OKB to WOKB, an ERC-20, to have it covered.
- **The circuit decides when, Solidity decides who gets what.** `verify` proves the circuit. The split between heirs, the gas caps on each transfer and the handling of tokens that fail are Solidity, covered by the Foundry tests and listed under [known limits in `contracts/README.md`](contracts/README.md#known-limits).
- **Coverage is what the owner's wallet holds and has approved.** A vault pulls `min(balance, allowance)` of each asset at release. Tokens the owner moves away or stops approving are not covered.
- **The owner cannot raise their own alarm.** Before release, every call the owner signs is a check-in, `poke()` and `distribute()` included. To try a Drill with one person, call `poke()` from another address.
- **A Drill expires after 7 days.** After that, every transaction to it reverts; reads still work.
- **The OKX Agentic Wallet path is not tested end to end** ([`packages/cli/README.md`](packages/cli/README.md)).
- **The keeper is a convenience.** `poke()` and `distribute()` are permissionless: anyone can call them, from any wallet ([`SECURITY.md`](SECURITY.md#if-atropyle-disappears)). The keeper in [`apps/backend`](apps/backend) only pays the gas for them.
- **Still to do.** The source verification on OKLink, a builder code (`builderCode` is `null` in [`deployments/xlayer.json`](deployments/xlayer.json)), and the listing of the MCP server in the MCP registry ([`server.json`](server.json)).

## Repository layout

| Path              | What                                                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/`      | Solidity contracts (Foundry)                                                                                                                                      |
| `circuits/`       | `@atropyle/circuits`: the policy circuit and its netlists                                                                                                         |
| `packages/sdk/`   | `@atropyle/sdk`: read, simulate, verify and prepare                                                                                                               |
| `packages/mcp/`   | `@atropyle/mcp`: the MCP server (stdio) and the shared operations (`@atropyle/mcp/ops`)                                                                           |
| `packages/cli/`   | `atropyle`: the CLI                                                                                                                                               |
| `skills/`         | Agent Skills `atropyle-estate-planning`, `atropyle-guardian` and `atropyle-heir`                                                                                  |
| `.claude-plugin/` | Claude Code marketplace and plugin                                                                                                                                |
| `examples/`       | `agent-mcp-client`: an MCP client that never signs, and client configs. `node-quickstart`: the SDK in about 40 lines                                              |
| `apps/web/`       | The web app (Next.js 16 static export, targets `vercel` and `deweb`), built by Plans 7A, 7B and 7C. Vercel serves it at https://atropyle.xyz (root `vercel.json`) |
| `deployments/`    | Deployed addresses, per chain                                                                                                                                     |
| `apps/backend/`   | `@atropyle/backend` (private): Supabase Edge Functions, email templates (React Email, EN and VI) and the keeper                                                   |
| `supabase/`       | Postgres migrations, the `pg_cron` schedule and the CLI config of the eight Edge Functions                                                                        |

## Development

Node.js 24 and Foundry 1.9.0.

```bash
git submodule update --init --recursive
npm ci
cd contracts && forge build && cd ..
npm run build                      # circuits, then the SDK
npm run build -w packages/mcp
npm run build -w packages/cli
node packages/cli/dist/bin.js verify
```

The build order matters: each package tests against the built `dist` of the packages it depends on. Then:

```bash
npm test
npm run typecheck
cd contracts && forge test && cd ..
npm run devnet                     # a local anvil devnet on port 8545 with the full contract set
```

[`AGENTS.md`](AGENTS.md) has every build and test command, the web app checks and the rules of this repository.

## License

[MIT](LICENSE).
