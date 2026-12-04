# Simplified Chinese terms of the web app

The third language of `src/**/*.messages.ts` (`defineMessages(en, vi, zh)`) is Simplified Chinese, for a mainland
reader. The English is the source; the Vietnamese shows where the site chose plain words over jargon. The terms match
`README.zh-CN.md`.

## Voice

- Plain words for a reader with no crypto knowledge: the human meaning first, technical detail behind "面向工程师".
- Warm and direct, like a careful person explaining something important. Short sentences. No translationese, no
  marketing superlatives.
- Never longer than the English needs. Buttons and labels are short verbs or nouns: 签到, 连接钱包, 运行证明.

## Typesetting

- Full-width punctuation: ，。：；！？（）“”‘’、. An em dash is ——, an ellipsis is ……; a trailing "…" of a loading
  state may stay "…".
- One space between Chinese and Latin letters or digits: `X Layer 主网`, `199 个逻辑门`, `5 分钟`. No space next to
  full-width punctuation.
- Keep untouched: product and token names (Atropyle, X Layer, TapeOut, OKB, USD₮0, ATRO, OKX Wallet, MetaMask, Drill
  when used as a name), code, commands, addresses, hashes, rule codes (P1–P9), `{placeholders}` (same names, any
  order), Markdown or HTML a string carries.
- No `~` and no `glue()`: those keep Vietnamese words together. Chinese breaks between any two characters.
- Digits stay digits. Where the English writes no digit (the story lines of `story.messages.ts`), the Chinese writes
  none either.

## Terms

| English                             | 中文                                          |
| ----------------------------------- | --------------------------------------------- |
| vault                               | 金库 (plain: 你的继承计划，保存在 X Layer 上) |
| inheritance plan                    | 继承计划                                      |
| owner                               | 所有者                                        |
| heir                                | 继承人                                        |
| guardian                            | 守护人 (plain: 你信任、可以替你确认的人)      |
| check in / check-in                 | 签到 (plain: 告诉它“我还在”)                  |
| alarm / raise the alarm             | 警报 / 拉响警报                               |
| alarm window (state "Alarm window") | 警报窗口期                                    |
| window                              | 窗口期                                        |
| recovery / recovery wallet          | 恢复 / 恢复钱包                               |
| release / released                  | 释放 / 已释放                                 |
| distribute                          | 分配                                          |
| share (of an heir)                  | 份额                                          |
| Drill                               | 演练 (Drill)：时钟以分钟计的真实金库          |
| keeper                              | keeper（任何人都能运行的自动信使）            |
| network fee (gas)                   | 网络手续费                                    |
| USD₮0                               | USD₮0 (plain: 一种数字美元)                   |
| approval / approve                  | 授权                                          |
| wallet / connect wallet             | 钱包 / 连接钱包                               |
| sign / signature                    | 签名                                          |
| transaction                         | 交易                                          |
| private key / seed phrase           | 私钥 / 助记词                                 |
| circuit / gate / netlist            | 电路 / 逻辑门 / 网表                          |
| processor                           | 处理器                                        |
| proof / run the proof               | 证明 / 运行证明                               |
| verify                              | 验证                                          |
| situation (one of 67,108,864)       | 种情况                                        |
| block / block explorer              | 区块 / 区块浏览器                             |
| mainnet                             | 主网                                          |
| For engineers                       | 面向工程师                                    |
| Beta — unaudited                    | Beta —— 未经审计                              |
| heir letter                         | 给继承人的信                                  |
| unaudited                           | 未经审计                                      |

State names: Active 生效中, Alarm window 警报窗口期, Recovery pending 等待恢复, Released to heirs 已交给继承人,
Released to the recovery wallet 已转到恢复钱包, Drill expired 演练已过期.

## Line breaks in headings

Chinese has no spaces, so a browser may break a heading inside a word (加 / 密资产). `h1` and `h2` under `:lang(zh)` use
`word-break: keep-all` (globals.css), so a line breaks only where the text allows it. In a long heading, mark those
places with `|` and wrap the string in `phrases()` (src/i18n/core.ts), which turns each `|` into a zero-width space:
`phrases('当你|再也|无法|签名，你的|加密资产|会|怎样？')`. Keep words such as 加密资产 and 继承人 inside one phrase.
