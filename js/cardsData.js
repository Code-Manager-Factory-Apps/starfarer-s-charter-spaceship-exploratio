const choice = (id, label, hint, resultText, effects = {}, costCredits) => ({
  id, label, hint, ...(costCredits == null ? {} : { costCredits }), resultText, effects
});

const card = (id, planetId, title, speaker, role, accent, body, choices, options = {}) => ({
  id, planetId, title, speaker, role, accent, body,
  oneShot: options.oneShot ?? true,
  priority: options.priority ?? 0,
  ...(options.condition ? { condition: options.condition } : {}),
  ...(options.puzzle ? { puzzle: options.puzzle } : {}),
  choices
});

// Conditions are plain data so the planet view can explain a locked follow-up.
// A card with oneShot=true retires when its id is added to state.seenCards.
export const PLANET_CARDS = [
  card('calyx-berth-fee', 'calyx', 'A berth with a view', 'Mara Venn', 'Portmaster', '#e4aa69', 'Port Calyx is busy enough that every clean docking slot has a price. The portmaster offers you a quiet berth and a useful introduction.', [
    choice('pay', 'Pay for the berth', 'Spend 35 credits; gain a guild contact.', 'Mara stamps your berth chit and points you toward the guild desk.', { credits: -35, factionRep: { guild: 2 }, setFlags: { calyxBerthPaid: true } }),
    choice('work', 'Earn it on a shift', 'No fee; take a small hull scrape.', 'You spend the shift unloading shield coils. The berth is yours, along with a nick in the paint.', { hull: -4, factionRep: { guild: 1 }, setFlags: { calyxBerthWorked: true } }),
    choice('decline', 'Keep moving', 'Leave your options open.', 'Mara nods and saves the slot for the next captain.', { setFlags: { calyxBerthDeclined: true } })
  ]),
  card('calyx-missing-crate', 'calyx', 'The missing crate', 'Jori Pell', 'Dock runner', '#80d8cf', 'A dock runner says a crate of medical filters vanished between customs and the clinic. The manifest has one suspiciously neat blank.', [
    choice('search', 'Search the cargo lane', 'Spend time; earn trust if you find it.', 'You follow the scuffed trolley marks to a service hatch and return the filters intact.', { credits: 24, factionRep: { guild: 1 }, setFlags: { calyxFiltersReturned: true } }),
    choice('buy', 'Replace the filters', 'Spend 30 credits and settle the dispute.', 'The clinic gets fresh filters. Jori files your name under “reliable”.', { credits: -30, setFlags: { calyxFiltersReplaced: true } }),
    choice('pass', 'Leave the dock crew to it', 'No cost and no commitment.', 'Jori folds the manifest and goes back to asking questions.', { setFlags: { calyxCrateIgnored: true } })
  ]),
  card('calyx-filters-thanks', 'calyx', 'A clean bill of health', 'Jori Pell', 'Dock runner', '#80d8cf', 'The clinic reports the returned filters kept a whole shift of workers breathing comfortably. Jori has a thank-you packet.', [
    choice('take', 'Accept the packet', 'Collect 45 credits.', 'The clinic sends a modest thank-you through the portmaster.', { credits: 45, setFlags: { calyxThanksCollected: true } }),
    choice('donate', 'Put it toward the clinic', 'Gain goodwill with the guild.', 'The packet goes straight into the clinic fund; the portmaster hears about it.', { factionRep: { guild: 3 }, setFlags: { calyxThanksDonated: true } })
  ], { condition: { flags: { calyxFiltersReturned: true }, notFlags: ['calyxThanksCollected', 'calyxThanksDonated'] }, priority: 8 }),
  card('calyx-salvage-wager', 'calyx', 'Three pings in the static', 'Sela Quill', 'Signal broker', '#c2a8ff', 'Sela has three noisy transponder returns from the old ring. One belongs to a sealed capsule, and she will wager on your read.', [
    choice('left', 'Track the low ping', 'A cautious read; no wager.', 'The low ping is a maintenance buoy. Sela hands over a clean route note.', { credits: 12, setFlags: { calyxPingRead: 'low' } }),
    choice('middle', 'Bet on the middle ping', 'Stake 20 credits; net +35 credits if correct.', 'The middle return resolves into a drifting capsule. The broker honors the wager.', { credits: 35, glory: 1, setFlags: { calyxPingRead: 'middle' } }),
    choice('right', 'Bet on the sharp ping', 'Stake 20 credits; this return is empty.', 'The sharp ping is a reflection off the station skin. Sela pays no wager.', { credits: -20, setFlags: { calyxPingRead: 'sharp' } })
  ], { puzzle: { type: 'signal-wager', prompt: 'The capsule carries a staggered beacon: low, then middle, then silence. Which return matches?', solutionChoiceId: 'middle' }, priority: 2 }),
  card('calyx-charter-seal', 'calyx', 'The first charter seal', 'Harbormaster Odo', 'Charter witness', '#e4aa69', 'Odo has watched how you treat crews and cargo. He can witness a first clause for a captain willing to carry its burden.', [
    choice('shelter', 'Pledge safe passage', 'Earn a favour; accept a future obligation.', 'Odo records your promise to shelter one civilian ship in danger.', { addFavour: 'Calyx: shelter one civilian ship in danger', setFlags: { charterShelterOath: true }, glory: 2 }),
    choice('open', 'Pledge open ledgers', 'Earn standing with working crews.', 'Your charter clause promises fair cargo accounting at every port.', { factionRep: { freeholders: 3 }, setFlags: { charterOpenLedger: true }, glory: 1 }),
    choice('wait', 'Wait for another port', 'Keep your charter unwritten for now.', 'Odo leaves the witness line blank without judgment.', { setFlags: { calyxSealDeferred: true } })
  ], { condition: { minGlory: 2, notFlags: ['charterShelterOath', 'charterOpenLedger', 'calyxSealDeferred'] }, priority: 5 }),

  card('orrery-quiet-orbit', 'orrery', 'A quiet orbit', 'Tavi Noll', 'Orbital cartographer', '#87b9f4', 'At the Orrery, a junior cartographer has found an unmarked moonlet hidden in the station’s own calibration noise.', [
    choice('publish', 'Publish the correction', 'Share the discovery; gain concord trust.', 'The corrected orbit goes into the public atlas with your name on the note.', { factionRep: { concord: 2 }, glory: 1, setFlags: { orreryOrbitPublished: true } }),
    choice('sell', 'Sell the private coordinates', 'Earn 48 credits; keep it quiet.', 'A survey cooperative buys the coordinates and promises a careful approach.', { credits: 48, setFlags: { orreryOrbitSold: true } }),
    choice('verify', 'Run another pass', 'Spend 12 credits on instrument time.', 'A second pass confirms the moonlet, but the useful launch window has passed.', { credits: -12, setFlags: { orreryOrbitVerified: true } })
  ]),
  card('orrery-mirror-puzzle', 'orrery', 'The mirror array', 'Professor Ilyan', 'Optics keeper', '#87b9f4', 'A damaged mirror array can be aligned with one of three control sequences. The safety diagram gives the order: amber, blue, then white.', [
    choice('amber-blue-white', 'Set amber → blue → white', 'Follow the safety diagram.', 'The array catches the star cleanly and projects a stable navigation fix.', { credits: 30, glory: 1, factionRep: { concord: 2 }, setFlags: { orreryArrayAligned: true } }),
    choice('blue-white-amber', 'Set blue → white → amber', 'Try the sequence from memory.', 'The mirrors flare out of phase. A fuse is lost and the keeper closes the panel.', { credits: -8, setFlags: { orreryArrayMisaligned: true } }),
    choice('leave', 'Decline the controls', 'Let the repair crew take over.', 'The crew tags the panel for a slower, safer repair.', { setFlags: { orreryArrayDeferred: true } })
  ], { puzzle: { type: 'sequence', prompt: 'Choose the sequence printed on the safety diagram.', solutionChoiceId: 'amber-blue-white' }, priority: 3 }),
  card('orrery-array-thanks', 'orrery', 'A stable fix', 'Professor Ilyan', 'Optics keeper', '#87b9f4', 'The aligned array has given three survey crews a reliable fix. Ilyan offers a little of the grant surplus.', [
    choice('accept', 'Take the grant share', 'Collect 40 credits.', 'Ilyan transfers the grant share and logs the successful repair.', { credits: 40, setFlags: { orreryGrantTaken: true } }),
    choice('return', 'Return it to the array fund', 'Gain concord standing.', 'Your share goes back into spare optics for the next repair.', { factionRep: { concord: 3 }, setFlags: { orreryGrantReturned: true } })
  ], { condition: { flags: { orreryArrayAligned: true }, notFlags: ['orreryGrantTaken', 'orreryGrantReturned'] }, priority: 7 }),

  card('khara-water-rights', 'khara', 'Water rights', 'Nemi Sorn', 'Well keeper', '#55d6c6', 'Khara’s deep well has enough water for one more convoy this week. Two settlements each believe they were promised the reserve.', [
    choice('share', 'Split the reserve', 'No immediate payout; reduce tension.', 'Nemi marks a shared schedule and both settlements send a grudging acceptance.', { factionRep: { freeholders: 2 }, setFlags: { kharaWaterShared: true } }),
    choice('north', 'Back the northern settlement', 'Gain a favour; anger the south.', 'The northern convoy fills first. A southern factor writes your name down.', { addFavour: 'Khara: northern settlement owes one water allotment', addGrudge: 'Khara: southern settlement disputes the water allotment', factionRep: { freeholders: 2 }, setFlags: { kharaWaterNorth: true } }),
    choice('south', 'Back the southern settlement', 'Gain a favour; anger the north.', 'The southern convoy fills first. A northern factor writes your name down.', { addFavour: 'Khara: southern settlement owes one water allotment', addGrudge: 'Khara: northern settlement disputes the water allotment', factionRep: { freeholders: 2 }, setFlags: { kharaWaterSouth: true } })
  ]),
  card('khara-well-reckoning', 'khara', 'A measured apology', 'Nemi Sorn', 'Well keeper', '#55d6c6', 'The settlement you left waiting has sent a measured apology request: restore part of the reserve and the dispute can cool.', [
    choice('pay', 'Restore the reserve', 'Spend 28 credits; clear the grudge.', 'Nemi returns the reserve and records the settlement’s acceptance.', { credits: -28, clearFlags: ['kharaWaterNorth', 'kharaWaterSouth'], setFlags: { kharaWaterRestored: true }, factionRep: { freeholders: 1 } }),
    choice('decline', 'Stand by the decision', 'Keep your credits; the grudge remains.', 'Nemi records that your decision stands. The settlement will remember.', { setFlags: { kharaWaterRestorationDeclined: true } })
  ], { condition: { anyFlags: ['kharaWaterNorth', 'kharaWaterSouth'], notFlags: ['kharaWaterRestored', 'kharaWaterRestorationDeclined'] }, priority: 6 }),
  card('khara-grain-contract', 'khara', 'The grain run', 'Bera Talm', 'Convoy factor', '#d2ad6c', 'A grain convoy needs an escort to Veridian. The contract is small, but a safe arrival matters to the growers.', [
    choice('accept', 'Accept the escort contract', 'Add a contract for 90 credits.', 'Bera seals the route order and puts your ship on the convoy manifest.', { addContract: { id: 'khara-grain-run', title: 'Escort grain to Veridian', planetId: 'veridian', reward: 90, glory: 2 }, setFlags: { grainRunAccepted: true } }),
    choice('advance', 'Take a 20 credit advance', 'Keep the cargo out of your schedule.', 'Bera pays for the route notes and hires another escort.', { credits: 20, setFlags: { grainRunAdvanceTaken: true } }),
    choice('decline', 'Decline politely', 'Leave the offer available to others.', 'Bera nods and sends the order to the next captain.', { setFlags: { grainRunDeclined: true } })
  ]),

  card('veridian-seed-bank', 'veridian', 'A seed bank in the dust', 'Edda Ro', 'Botanist', '#84df9f', 'Veridian’s seed vault needs a courier before the next dust front. The sealed case is light; the responsibility is not.', [
    choice('carry', 'Carry the case', 'Accept a contract worth 110 credits.', 'Edda adds your ship to the courier record and hands you the sealed case.', { addContract: { id: 'veridian-seed-case', title: 'Deliver the seed case to Solace', planetId: 'solace', reward: 110, glory: 2 }, setFlags: { seedCaseAccepted: true } }),
    choice('fund', 'Fund a local courier', 'Spend 32 credits; gain concord trust.', 'A local pilot takes the case with a fresh seal and your name as sponsor.', { credits: -32, factionRep: { concord: 2 }, setFlags: { seedCaseFunded: true } }),
    choice('decline', 'Decline the route', 'Keep your hold clear.', 'Edda places the case back in its temperature cradle.', { setFlags: { seedCaseDeclined: true } })
  ]),
  card('veridian-seed-delivery', 'solace', 'Green in a glass case', 'Edda Ro', 'Botanist', '#84df9f', 'The courier registry confirms the seed case reached Solace. Edda has a packet of nursery credits for your trouble.', [
    choice('collect', 'Collect the reward', 'Resolve the contract for 110 credits and 2 glory.', 'The contract is closed and the nursery records a successful delivery.', { resolveContract: 'veridian-seed-case', credits: 110, glory: 2, setFlags: { seedCaseDelivered: true } }),
    choice('gift', 'Gift the reward to the nursery', 'Gain concord standing.', 'You close the contract and redirect the reward into Veridian’s seed beds.', { resolveContract: 'veridian-seed-case', factionRep: { concord: 4 }, glory: 1, setFlags: { seedCaseGifted: true } })
  ], { condition: { flags: { seedCaseAccepted: true }, notFlags: ['seedCaseDelivered', 'seedCaseGifted'] }, priority: 8 }),
  card('veridian-wind-vow', 'veridian', 'A promise under the windbreak', 'Marshal Teren', 'Habitat marshal', '#84df9f', 'A windbreak crew asks for a charter oath: if their shield mast fails, you will answer their distress ping.', [
    choice('swear', 'Swear the response oath', 'Record a favour owed to the crew.', 'The crew adds your response code to its emergency slate.', { addFavour: 'Veridian: answer the windbreak crew distress ping', setFlags: { windbreakOath: true }, glory: 2 }),
    choice('sponsor', 'Sponsor a replacement mast', 'Spend 55 credits; earn trust.', 'A new mast is ordered before the next weather cycle.', { credits: -55, factionRep: { concord: 2 }, setFlags: { windbreakSponsored: true } }),
    choice('pass', 'Make no promise', 'Keep your route flexible.', 'Teren thanks you for being clear about your limits.', { setFlags: { windbreakPassed: true } })
  ]),

  card('solace-lanterns', 'solace', 'Lanterns for the night shift', 'Miko Vale', 'Station medic', '#f3c98b', 'The night clinic is short on power cells. A shipment is due, but the customs desk has held it for a missing signature.', [
    choice('sign', 'Witness the clinic request', 'Gain concord trust and a small payment.', 'Your witness lets the clinic collect the cells before the shift begins.', { credits: 18, factionRep: { concord: 2 }, setFlags: { solaceCellsReleased: true } }),
    choice('buy', 'Buy cells from station stock', 'Spend 26 credits; help the clinic now.', 'The clinic lights its treatment bay while customs reviews the shipment.', { credits: -26, factionRep: { concord: 1 }, setFlags: { solaceCellsBought: true } }),
    choice('wait', 'Wait for the paperwork', 'No cost; no immediate help.', 'Miko puts the request back in the queue and keeps the lanterns low.', { setFlags: { solaceCellsWaited: true } })
  ]),
  card('solace-return-favour', 'solace', 'The answered ping', 'Miko Vale', 'Station medic', '#f3c98b', 'The windbreak crew’s distress ping came through. Miko can patch your hull while the clinic crew handles the mast relay.', [
    choice('patch', 'Take the patch', 'Restore 14 hull; discharge your favour.', 'The clinic crew patches your hull and sends a relay team to Veridian.', { hull: 14, setFlags: { windbreakFavourAnswered: true } }),
    choice('decline', 'Send the relay team first', 'Discharge the favour without repair.', 'The relay team departs immediately; Miko keeps the patch kit for another ship.', { setFlags: { windbreakFavourAnswered: true, solacePatchDeclined: true } })
  ], { condition: { flags: { windbreakOath: true }, notFlags: ['windbreakFavourAnswered'] }, priority: 10 }),
  card('solace-passage-oath', 'solace', 'The quiet passage oath', 'Archivist Sen', 'Concord witness', '#b8c5ff', 'Sen asks you to promise that refugees aboard your ship will be given a safe route, even when the route is inconvenient.', [
    choice('promise', 'Promise safe passage', 'Record a favour and earn glory.', 'Sen enters your promise in the station ledger.', { addFavour: 'Solace: provide safe passage for one refugee party', glory: 2, setFlags: { solaceSafePassageOath: true } }),
    choice('fund', 'Fund the passage pool', 'Spend 45 credits; avoid an open oath.', 'Your credits reserve a passage berth for a family in transit.', { credits: -45, factionRep: { concord: 2 }, setFlags: { solacePassageFunded: true } }),
    choice('decline', 'Decline the oath', 'No cost.', 'Sen closes the ledger without pressing you.', { setFlags: { solaceOathDeclined: true } })
  ]),

  card('dross-customs', 'dross', 'A customs clerk’s question', 'Clerk Varo', 'Customs officer', '#d39a74', 'Dross customs has found a mismatched cargo weight in your papers. The clerk gives you a chance to explain before the hold is inspected.', [
    choice('declare', 'Declare the discrepancy', 'Pay 18 credits; clear the record.', 'The clerk corrects the entry and lets your ship pass with a clean stamp.', { credits: -18, factionRep: { guild: 1 }, setFlags: { drossDeclared: true } }),
    choice('inspect', 'Invite an inspection', 'Lose time; earn a clean record.', 'The crew checks every crate and finds nothing concealed.', { factionRep: { guild: 2 }, setFlags: { drossInspected: true } }),
    choice('bribe', 'Offer an unofficial fee', 'Pay 40 credits; gain a customs grudge.', 'Varo takes the money and quietly keeps a copy of the discrepancy.', { credits: -40, addGrudge: 'Dross customs: clerk Varo kept a record of the unofficial fee', setFlags: { drossFeePaid: true } })
  ]),
  card('dross-reckoning', 'dross', 'A paper trail', 'Clerk Varo', 'Customs officer', '#d39a74', 'Varo returns with the old discrepancy in hand. A clean voluntary correction will settle the ledger; arguing will make it an official dispute.', [
    choice('correct', 'Correct the ledger', 'Pay 22 credits and clear the matter.', 'Varo records the correction and closes the inspection file.', { credits: -22, factionRep: { guild: 1 }, setFlags: { drossLedgerCorrected: true } }),
    choice('contest', 'Contest the record', 'Keep credits; take a guild grudge.', 'The clerk files your response as a formal dispute.', { addGrudge: 'Dross customs: an unresolved cargo weight dispute', factionRep: { guild: -2 }, setFlags: { drossLedgerContested: true } })
  ], { condition: { flags: { drossFeePaid: true }, notFlags: ['drossLedgerCorrected', 'drossLedgerContested'] }, priority: 7 }),
  card('dross-repair-contract', 'dross', 'Patch the refinery tug', 'Asha Kett', 'Yard forewoman', '#d39a74', 'A refinery tug needs a short escort to the repair gantry. Its crew can pay, but the route crosses a debris lane.', [
    choice('escort', 'Escort the tug', 'Accept the repair contract for 125 credits.', 'Asha puts your ship on the gantry schedule and transfers the route beacon.', { addContract: { id: 'dross-tug-escort', title: 'Escort the refinery tug', planetId: 'dross', reward: 125, glory: 2 }, setFlags: { drossTugAccepted: true } }),
    choice('advance', 'Take the route fee only', 'Earn 25 credits now.', 'Asha pays for your route beacon and calls another escort.', { credits: 25, setFlags: { drossTugAdvance: true } }),
    choice('decline', 'Decline the escort', 'No change to your ledger.', 'Asha puts the request on the yard board.', { setFlags: { drossTugDeclined: true } })
  ]),

  card('pyre-ash-rescue', 'pyre', 'A beacon in the ash', 'Kell Arvo', 'Rescue pilot', '#ff805d', 'A rescue beacon is blinking on the far side of the ash belt. Corsair patrols are close, and Kell needs a second ship to make the pickup.', [
    choice('rescue', 'Fly the pickup', 'Take 6 hull damage; gain glory and a favour.', 'You guide two miners out of the belt before the beacon disappears.', { hull: -6, glory: 3, addFavour: 'Pyre: miners owe one emergency fuel cell', factionRep: { freeholders: 2 }, setFlags: { pyreMinersRescued: true } }),
    choice('relay', 'Relay the beacon coordinates', 'No hull risk; earn a smaller reward.', 'Kell reaches the miners with a clearer beacon and shares the rescue fee.', { credits: 35, factionRep: { freeholders: 1 }, setFlags: { pyreBeaconRelayed: true } }),
    choice('decline', 'Keep clear of the patrols', 'No cost.', 'Kell marks the beacon as unresolved and keeps looking for help.', { setFlags: { pyreRescueDeclined: true } })
  ]),
  card('pyre-fuel-favour', 'pyre', 'Fuel for the return leg', 'Kell Arvo', 'Rescue pilot', '#ff805d', 'The rescued miners have sent the emergency fuel cell they promised. Kell asks whether you want it or would rather leave it in the rescue cache.', [
    choice('take', 'Take the fuel cell', 'Restore 10 hull.', 'The cell powers a careful field patch to your hull.', { hull: 10, setFlags: { pyreFuelCollected: true } }),
    choice('cache', 'Leave it in the rescue cache', 'Gain freeholder standing.', 'Kell logs your cell for the next ship that needs a way home.', { factionRep: { freeholders: 3 }, setFlags: { pyreFuelCached: true } })
  ], { condition: { flags: { pyreMinersRescued: true }, notFlags: ['pyreFuelCollected', 'pyreFuelCached'] }, priority: 8 }),
  card('pyre-claim-wager', 'pyre', 'The old claim marker', 'Dema Rusk', 'Claim runner', '#ff805d', 'Dema wagers that an old claim marker points to a sealed tool locker. Its sequence reads two short flashes, one long, then two short.', [
    choice('short-long-short', 'Read short, long, short', 'Stake 15 credits; net +30 credits if correct.', 'The locker opens with survey tools still sealed inside.', { credits: 30, setFlags: { pyreClaimSolved: true } }),
    choice('long-short-long', 'Read long, short, long', 'Stake 15 credits; lose 15 if incorrect.', 'The marker resets without opening the locker. Dema collects the stake.', { credits: -15, setFlags: { pyreClaimMissed: true } }),
    choice('no-wager', 'Skip the wager', 'No risk.', 'Dema keeps the marker and looks for another claimant.', { setFlags: { pyreClaimSkipped: true } })
  ], { puzzle: { type: 'signal-sequence', prompt: 'Match the written flashes: two short, one long, two short.', solutionChoiceId: 'short-long-short' }, priority: 2 }),

  card('halcyon-drydock', 'halcyon', 'A berth at the drydock', 'Yun Sato', 'Drydock engineer', '#a8d7dc', 'Halcyon’s drydock has room for one more ship on the shield lattice. Yun offers a quick patch if you help test the calibration.', [
    choice('test', 'Run the calibration', 'Gain concord standing.', 'The lattice catches cleanly and Yun tunes your shield phase.', { factionRep: { concord: 2 }, setFlags: { halcyonLatticeTested: true } }),
    choice('pay', 'Pay for a standard patch', 'Spend 24 credits; restore 12 hull.', 'A yard hand replaces the scorched plates and marks the invoice paid.', { credits: -24, hull: 12, setFlags: { halcyonPatchBought: true } }),
    choice('decline', 'Keep your ship as it is', 'No cost.', 'Yun returns the tools to the bench.', { setFlags: { halcyonPatchDeclined: true } })
  ]),
  card('halcyon-escort-contract', 'halcyon', 'The lattice escort', 'Yun Sato', 'Drydock engineer', '#a8d7dc', 'A calibration barge needs an escort through the outer lane. Yun will pay on arrival and note the ship that kept the lattice safe.', [
    choice('accept', 'Take the escort contract', 'Add a contract for 145 credits.', 'Yun hands you the lane beacon and writes the arrival condition into the ledger.', { addContract: { id: 'halcyon-lattice-escort', title: 'Escort the calibration barge', planetId: 'halcyon', reward: 145, glory: 3 }, setFlags: { latticeEscortAccepted: true } }),
    choice('repair', 'Ask for a hull patch instead', 'Restore 8 hull.', 'Yun patches a weak seam and offers the contract to another captain.', { hull: 8, setFlags: { latticeEscortPatch: true } }),
    choice('decline', 'Decline the route', 'No cost.', 'Yun posts the escort request at the drydock.', { setFlags: { latticeEscortDeclined: true } })
  ]),

  card('aether-charter-hearing', 'aether', 'The charter hearing', 'Magistrate Oryn', 'Crown clerk', '#c8b5ff', 'The Crown hearing is open. The magistrate wants a charter that can survive a hard choice: protect a neutral convoy, back a lawful patrol, or claim authority yourself.', [
    choice('neutral', 'Charter neutral convoy protection', 'Gain concord standing and a recorded favour.', 'The hearing writes convoy safety into your charter’s first public clause.', { factionRep: { concord: 3 }, addFavour: 'Aether: protect one neutral convoy under charter', setFlags: { charterNeutralClause: true }, glory: 3 }),
    choice('patrol', 'Charter lawful patrol support', 'Gain guild standing; earn a Corsair grudge.', 'The Crown recognizes a patrol mandate and the Corsairs note your alignment.', { factionRep: { guild: 3, corsairs: -2 }, addGrudge: 'Corsairs: charter captain backed the Crown patrol', setFlags: { charterPatrolClause: true }, glory: 3 }),
    choice('claim', 'Claim an independent mandate', 'Gain glory and a freeholder favour.', 'You refuse both blocs and accept responsibility for ships that sign on freely.', { glory: 5, factionRep: { freeholders: 3 }, addFavour: 'Aether: free captains may invoke your independent mandate', setFlags: { charterIndependentMandate: true } })
  ], { condition: { minGlory: 8, notFlags: ['charterNeutralClause', 'charterPatrolClause', 'charterIndependentMandate'] }, priority: 12 }),
  card('aether-final-articles', 'aether', 'The final articles', 'Magistrate Oryn', 'Crown clerk', '#c8b5ff', 'Oryn lays out the completed articles. The witness seals are ready; your final clause will decide what the charter protects first.', [
    choice('commons', 'Protect shared lanes', 'Gain glory and concord standing.', 'The charter reserves shared lanes for civilian traffic and mutual rescue.', { glory: 6, factionRep: { concord: 4 }, setFlags: { charterEndingCommons: true }, chronicle: 'Signed the Starfarer Charter with shared lanes and mutual rescue protected.' }),
    choice('captains', 'Protect captain autonomy', 'Gain glory and freeholder standing.', 'The charter protects each signatory’s right to refuse a faction’s command.', { glory: 6, factionRep: { freeholders: 4 }, setFlags: { charterEndingAutonomy: true }, chronicle: 'Signed the Starfarer Charter with independent captains’ autonomy protected.' }),
    choice('stability', 'Protect a stable patrol', 'Gain glory and guild standing.', 'The charter gives its patrol a narrow mandate with a public review clause.', { glory: 6, factionRep: { guild: 4 }, setFlags: { charterEndingPatrol: true }, chronicle: 'Signed the Starfarer Charter with a limited, reviewable patrol mandate.' })
  ], { condition: { minGlory: 14, anyFlags: ['charterNeutralClause', 'charterPatrolClause', 'charterIndependentMandate'], notFlags: ['charterEndingCommons', 'charterEndingAutonomy', 'charterEndingPatrol'] }, priority: 20 }),
  card('aether-hearing-favour', 'aether', 'A clause put to use', 'Magistrate Oryn', 'Crown clerk', '#c8b5ff', 'The hearing’s first clause has been tested by a stranded convoy. Oryn asks how the charter should record your intervention.', [
    choice('honor', 'Honor the clause', 'Gain 55 credits and close the favour.', 'The convoy is safely routed and the charter records its first fulfilled promise.', { credits: 55, glory: 2, setFlags: { aetherClauseHonored: true } }),
    choice('defer', 'Defer the response', 'Keep the promise open.', 'Oryn leaves the clause active and marks the convoy as awaiting aid.', { setFlags: { aetherClauseDeferred: true } })
  ], { condition: { anyFlags: ['charterNeutralClause', 'charterPatrolClause', 'charterIndependentMandate'], notFlags: ['aetherClauseHonored', 'aetherClauseDeferred'] }, priority: 9 }),

  card('throne-last-witness', 'throne', 'The last witness', 'Captain’s Advocate Rhea', 'Charter advocate', '#e7cf91', 'On Throne, the final witness asks what you have learned from the ports: a charter is a promise, a tool, or a shelter. Your answer will be remembered.', [
    choice('promise', 'A charter is a promise', 'Seal a durable oath; gain glory.', 'Rhea records a promise to answer distress calls before collecting a fee.', { glory: 5, addFavour: 'Throne: answer the next distress call before taking payment', setFlags: { throneWitnessPromise: true }, chronicle: 'At Throne, named the charter a promise to answer distress before profit.' }),
    choice('tool', 'A charter is a tool', 'Gain standing with the guild.', 'Rhea records your commitment to publish terms and keep them legible.', { glory: 4, factionRep: { guild: 3 }, setFlags: { throneWitnessTool: true }, chronicle: 'At Throne, named the charter a tool for fair, legible agreements.' }),
    choice('shelter', 'A charter is a shelter', 'Gain standing with freeholders.', 'Rhea records a charter whose first duty is a place for people to land safely.', { glory: 4, factionRep: { freeholders: 3 }, setFlags: { throneWitnessShelter: true }, chronicle: 'At Throne, named the charter a shelter for people between ports.' })
  ], { condition: { minGlory: 18, anyFlags: ['charterEndingCommons', 'charterEndingAutonomy', 'charterEndingPatrol'], notFlags: ['throneWitnessPromise', 'throneWitnessTool', 'throneWitnessShelter'] }, priority: 20 }),
  card('throne-charter-bounty', 'throne', 'A charter’s first bounty', 'Keeper Ansel', 'Ledger keeper', '#e7cf91', 'A recovered registry lists one bounty still payable for an old rescue. The ledger keeper can route it to your purse or to the port fund.', [
    choice('claim', 'Claim the bounty', 'Collect 160 credits.', 'The old rescue bounty is paid against your charter record.', { credits: 160, setFlags: { throneBountyClaimed: true } }),
    choice('fund', 'Give it to the port fund', 'Gain glory and freeholder standing.', 'The port fund gains a reserve for crews between contracts.', { glory: 2, factionRep: { freeholders: 3 }, setFlags: { throneBountyFunded: true } })
  ], { condition: { minGlory: 12, notFlags: ['throneBountyClaimed', 'throneBountyFunded'] }, priority: 4 })
];

const encounter = (id, title, speaker, role, accent, body, choices, options = {}) => ({
  id, planetId: null, title, speaker, role, accent, body,
  oneShot: false,
  priority: options.priority ?? 0,
  ...(options.condition ? { condition: options.condition } : {}),
  ...(options.puzzle ? { puzzle: options.puzzle } : {}),
  choices
});

export const SPACE_ENCOUNTERS = [
  encounter('space-distress-courier', 'A courier’s distress ping', 'Lio Fer', 'Courier', '#8fe0dc', 'A courier is coasting with a dead stabilizer. The cargo is sealed, the crew is calm, and a patrol may be close behind.', [
    choice('tow', 'Tow them to a safe lane', 'Take 4 hull damage; earn glory.', 'Your tow line steadies the courier long enough for a rescue tender to reach them.', { hull: -4, glory: 2, factionRep: { freeholders: 1 } }),
    choice('parts', 'Send a stabilizer part', 'Spend 18 credits; help without boarding.', 'The part locks in cleanly and the courier resumes a slow, controlled drift.', { credits: -18, factionRep: { guild: 1 } }),
    choice('pass', 'Mark the ping and continue', 'No cost.', 'You relay the coordinates to the sector traffic net and continue your route.', { setFlags: { lastDistressRelayed: true } })
  ]),
  encounter('space-pirate-shakedown', 'A Corsair shakedown', 'Rusk Dain', 'Corsair captain', '#ff816d', 'A Corsair cutter matches your speed and asks for a “lane toll.” Its guns are cold for now, but not pointed away.', [
    choice('pay', 'Pay the toll', 'Lose 32 credits; avoid a fight.', 'The cutter takes the toll and peels away without firing.', { credits: -32 }),
    choice('stand', 'Stand your ground', 'Take 7 hull damage; gain glory.', 'A short exchange drives the cutter off the lane.', { hull: -7, glory: 2, factionRep: { corsairs: -2 } }),
    choice('talk', 'Offer a useful route note', 'Spend 10 credits; reduce tension.', 'The captain accepts the note as payment and lets you pass.', { credits: -10, factionRep: { corsairs: 1 } })
  ]),
  encounter('space-derelict-cache', 'The silent survey pod', 'Automated beacon', 'Unclaimed craft', '#b3c2ff', 'A sealed survey pod turns slowly against the stars. Its beacon is intact, but the hatch seal is not.', [
    choice('salvage', 'Salvage the tool locker', 'Gain 42 credits; take 3 hull damage.', 'You recover a compact tool set and leave the pod beacon powered.', { credits: 42, hull: -3 }),
    choice('tow', 'Tow the pod intact', 'Gain glory and concord trust.', 'You attach a tow cable and send the pod toward the nearest survey station.', { glory: 1, factionRep: { concord: 2 } }),
    choice('leave', 'Leave it sealed', 'Relay its coordinates.', 'The beacon coordinates enter the public salvage registry.', { factionRep: { concord: 1 } })
  ]),
  encounter('space-customs-check', 'Lane inspection', 'Inspector Pell', 'Guild customs', '#e5c27b', 'A Guild inspection skiff requests your cargo declaration. The scanner shows a harmless but unexplained mass reading.', [
    choice('open', 'Open the cargo hold', 'Take a brief hull inspection; gain trust.', 'The inspector finds nothing concealed and clears your transponder.', { factionRep: { guild: 2 }, setFlags: { lastInspectionClean: true } }),
    choice('fee', 'Pay the expedited fee', 'Lose 20 credits.', 'The skiff logs the fee and releases your ship to the lane.', { credits: -20 }),
    choice('refuse', 'Refuse inspection', 'Gain a guild grudge.', 'The inspector records your refusal and lets you leave under a watch notice.', { factionRep: { guild: -2 }, addGrudge: 'Guild customs: refused a lane inspection' })
  ]),
  encounter('space-fuel-barge', 'A barge out of fuel', 'Nara Sol', 'Barge pilot', '#f2b77f', 'A fuel barge has lost its drive and is drifting toward a debris ribbon. Its pilot asks for a push clear of the rocks.', [
    choice('push', 'Push the barge clear', 'Take 3 hull damage; earn 28 credits.', 'You nudge the barge into a stable lane and its pilot transfers the promised fee.', { hull: -3, credits: 28, factionRep: { freeholders: 1 } }),
    choice('fuel', 'Transfer a reserve cell', 'Spend 16 credits; gain a favour.', 'The barge restarts its drive and logs your ship as a trusted helper.', { credits: -16, addFavour: 'Space lane: barge pilot owes one reserve fuel cell' }),
    choice('relay', 'Relay their location', 'No cost; help is on the way.', 'A nearby tender confirms the ping and turns toward the barge.', { factionRep: { guild: 1 } })
  ]),
  encounter('space-lost-navigation', 'A ship off the chart', 'Mira Dane', 'Independent navigator', '#a6d9ff', 'A small ship is broadcasting a navigation loop. Its pilot can see the same three beacon labels repeating: north, east, north, east.', [
    choice('break-loop', 'Plot south from the loop', 'Correct the route and gain glory.', 'You identify the false beacon pair and guide Mira back to a real lane.', { glory: 1, factionRep: { freeholders: 2 }, setFlags: { lastNavigatorHelped: true } }),
    choice('sell-map', 'Sell a route chart', 'Gain 24 credits.', 'Mira buys your chart and sets a course toward a known gate.', { credits: 24 }),
    choice('ignore', 'Leave the channel', 'No change.', 'The looping call fades behind you.', {})
  ], { puzzle: { type: 'navigation', prompt: 'The loop alternates north, east. Which direction breaks it toward the safe lane?', solutionChoiceId: 'break-loop' } }),
  encounter('space-charter-envoy', 'An envoy between lanes', 'Envoy Sera', 'Concord envoy', '#c7b5ff', 'A Concord envoy’s shuttle has missed its rendezvous. They ask whether your charter can guarantee safe passage through the next lane.', [
    choice('escort', 'Escort the shuttle', 'Gain glory and a concord favour.', 'Your ship shepherds the envoy through the lane and receives a public commendation.', { glory: 2, factionRep: { concord: 2 }, addFavour: 'Concord: envoy owes one public commendation' }),
    choice('coordinates', 'Share safe coordinates', 'Spend 8 credits on a beacon packet.', 'The envoy receives a verified route and continues without an escort.', { credits: -8, factionRep: { concord: 1 } }),
    choice('decline', 'Decline the escort', 'Keep your route.', 'The shuttle acknowledges your reply and calls the next ship on the lane.', {})
  ]),
  encounter('space-meteor-shepherd', 'A broken meteor shepherd', 'Toma Venn', 'Freeholder tug pilot', '#edcc83', 'A tug’s shepherd array has failed, leaving a string of ore fragments drifting toward a shipping lane.', [
    choice('recalibrate', 'Recalibrate the array', 'Gain freeholder trust.', 'The fragments settle into the tug’s collection field and the lane clears.', { factionRep: { freeholders: 2 } }),
    choice('collect', 'Collect the loose ore', 'Gain 36 credits; take 2 hull damage.', 'You gather a small ore cluster before guiding the rest away from traffic.', { credits: 36, hull: -2 }),
    choice('mark', 'Mark a safe boundary', 'No cost; gain guild trust.', 'Your boundary beacon gives passing freighters room to steer.', { factionRep: { guild: 1 } })
  ]),
  encounter('space-long-range-echo', 'A voice in the echo band', 'Unknown caller', 'Weak transmission', '#8ed6d0', 'A repeating message comes through the echo band: “third marker, keep the blue side.” A distant rescue beacon is fading.', [
    choice('third-blue', 'Follow the third marker, blue side', 'Reach the beacon; earn glory.', 'You find a stranded surveyor and relay their coordinates to a rescue tender.', { glory: 2, factionRep: { concord: 1 }, setFlags: { lastEchoResolved: true } }),
    choice('sell-echo', 'Sell the echo coordinates', 'Gain 20 credits.', 'A salvage broker buys the faint coordinates and takes responsibility for the search.', { credits: 20 }),
    choice('mute', 'Mute the band', 'Continue your flight.', 'You silence the echo and keep your present course.', {})
  ], { puzzle: { type: 'beacon', prompt: 'Follow the literal instruction in the message: third marker, blue side.', solutionChoiceId: 'third-blue' } })
];

function hasFlag(state, key) {
  return Boolean(state?.flags?.[key]);
}

function meetsCondition(state, condition = {}) {
  const glory = Number(state?.glory ?? 0);
  if (condition.minGlory != null && glory < condition.minGlory) return false;
  if (condition.maxGlory != null && glory > condition.maxGlory) return false;
  if (condition.flags && !Object.keys(condition.flags).every((key) => hasFlag(state, key))) return false;
  if (condition.anyFlags && !condition.anyFlags.some((key) => hasFlag(state, key))) return false;
  if (condition.notFlags && condition.notFlags.some((key) => hasFlag(state, key))) return false;
  for (const [faction, bound] of Object.entries(condition.factionRep ?? {})) {
    const rep = Number(state?.factions?.[faction] ?? 0);
    if (bound.min != null && rep < bound.min) return false;
    if (bound.max != null && rep > bound.max) return false;
  }
  return true;
}

export function getAvailablePlanetCards(state, pid) {
  const seen = new Set(state?.seenCards ?? []);
  return PLANET_CARDS
    .filter((entry) => entry.planetId === pid && (!entry.oneShot || !seen.has(entry.id)) && meetsCondition(state, entry.condition))
    .sort((a, b) => b.priority - a.priority);
}

export function pickSpaceEncounter(state, sid) {
  const seen = new Set(state?.seenCards ?? []);
  const candidates = SPACE_ENCOUNTERS.filter((entry) => meetsCondition(state, entry.condition));
  if (!candidates.length) return null;
  const fresh = candidates.filter((entry) => !seen.has(entry.id));
  const pool = fresh.length ? fresh : candidates;
  const sector = String(sid ?? state?.sectorId ?? '');
  const seed = [state?.glory ?? 0, state?.credits ?? 0, state?.stats?.planetsVisited ?? 0, sector.length]
    .reduce((sum, value) => (sum + Number(value || 0)) >>> 0, 0);
  return pool[seed % pool.length] ?? null;
}

export function getCardById(id) {
  return [...PLANET_CARDS, ...SPACE_ENCOUNTERS].find((entry) => entry.id === id) ?? null;
}
