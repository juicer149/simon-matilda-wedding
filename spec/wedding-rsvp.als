/* Changes to saved replies, as rsvp/services.py makes them: per-person status,
   handing over the contact, infants, allergies, guest limits, stale forms,
   the deadline and the log. A first reply is only modelled as far as how it
   is settled. Addresses, mails and links are in wedding-links.als, the hosts'
   invitations in wedding-invitations.als.
   Not modelled: names and messages as text, the ceiling on people who have
   dropped out (MAX_PEOPLE), and two requests inside one transaction.

   Last run in full with Alloy 6.2.0 (see the commands at the end):
     java -jar alloy.jar exec -f -s glucose -o <folder> spec/wedding-rsvp.als
   Every run has an instance and every check holds, except the deliberately
   false RawBusChoicesWouldAlsoWork, which has a counterexample. */
module wedding_rsvp
open util/integer

sig Response {}

abstract sig Kind {}
one sig Adult, Infant extends Kind {}

sig Guest { party: one Response, kind: one Kind }
// Abstract identities for opaque UUIDs. Values have no order.
sig Version {}

abstract sig Meal {}
one sig Meat, Fish, Vegetarian extends Meal {}

// Guest.Allergy. A guest has a set of them: one row per guest and choice.
abstract sig Allergy {}
one sig Gluten, Lactose, Nuts, Shellfish extends Allergy {}
// The free text for anything else. Only whether it changes matters here.
sig Text {}

abstract sig EditWindow {}
one sig Open, Closed extends EditWindow {}

abstract sig Actor {}
sig GuestSession extends Actor { authorized: one Response }
sig Admin extends Actor {}

abstract sig EditResult {}
one sig Applied, Unchanged, Refused, Conflict, TooManyGuests extends EditResult {}

// A reply as stored. Those in people but not in coming are "not coming".
sig Answer {
  partyOf: one Response,
  people: some Guest,
  coming: set Guest,
  contact: one Guest,
  busChoices: set Guest,
  meals: Guest -> lone Meal,
  allergies: Guest -> set Allergy,
  other: Guest -> lone Text,
  places: one Int                  // extra_places, beyond the usual limits
} {
  places >= 0 and places <= 3
  people in party.partyOf
  coming + contact + busChoices + meals.Meal + allergies.Allergy + other.Text in people
  // The constraints of the database (rsvp/models.py).
  contact.@kind = Adult
  no (busChoices + meals.Meal) & @kind.Infant
  coming & @kind.Adult in meals.Meal
}

// What somebody sends: anybody may be left out, and the contact person may be
// marked as not coming.
sig Form {
  about: one Response,
  named: some Guest,
  attending: set Guest,
  asContact: one Guest,
  bus: set Guest,
  dish: Guest -> lone Meal,
  chosen: Guest -> set Allergy,
  text: Guest -> lone Text
} {
  named in party.about
  attending + asContact + bus + dish.Meal + chosen.Allergy + text.Text in named
  asContact.kind = Adult
  no (bus + dish.Meal) & kind.Infant
  attending & kind.Adult in dish.Meal
}

sig EditEvent {
  changedBy: one Actor,
  changedResponse: one Response,
  previousVersion: one Version,
  newVersion: one Version,
  affected: set Guest
}

sig Snapshot {
  window: one EditWindow,
  answers: Response -> one Answer,
  versions: Response -> one Version,
  usedVersions: set Version,
  log: set EditEvent
} {
  all r: Response | r.(answers).partyOf = r
  Response.versions in usedVersions
}

fun busList[s: Snapshot]: set Guest {
  { g: Guest | let a = g.party.(s.answers) | g in a.coming & a.busChoices }
}

// selectors.diet_list: the kitchen. Allergies, a text or both.
fun dietList[s: Snapshot]: set Guest {
  { g: Guest | let a = g.party.(s.answers) |
    g in a.coming and some (g.(a.allergies) + g.(a.other)) }
}

fun allergyList[s: Snapshot, x: Allergy]: set Guest {
  { g: Guest | let a = g.party.(s.answers) | g in a.coming and x in g.(a.allergies) }
}

// --- Guest limits (services.room) -------------------------------------------
// RSVP_MAX_EXTRA_GUESTS = 2: at most one extra adult and one infant, and the
// places a host has given beyond that. Only those who come count.

fun companions[gs: set Guest]: Int {
  some gs & kind.Adult implies minus[#(gs & kind.Adult), 1] else 0
}

fun infants[gs: set Guest]: Int { #(gs & kind.Infant) }

fun extras[gs: set Guest]: Int { plus[companions[gs], infants[gs]] }

// May a guest save these as coming, when those in saved were coming before and
// a host has given this many places?
pred withinRoom[wanted, saved: set Guest, given: Int] {
  companions[wanted] <= larger[plus[1, given], companions[saved]]
  infants[wanted] <= larger[plus[1, given], infants[saved]]
  extras[wanted] <= larger[plus[2, given], extras[saved]]
}

pred withinUsualLimits[gs: set Guest] { withinRoom[gs, none, 0] }

// rules.places_needed
fun needed[gs: set Guest]: Int {
  larger[larger[0, minus[extras[gs], 2]], larger[minus[companions[gs], 1], minus[infants[gs], 1]]]
}

pred sameFacts[g: Guest, a, b: Answer] {
  g in a.people iff g in b.people
  g in a.coming iff g in b.coming
  g = a.contact iff g = b.contact
  g in a.busChoices iff g in b.busChoices
  g.(a.meals) = g.(b.meals)
  g.(a.allergies) = g.(b.allergies)
  g.(a.other) = g.(b.other)
}

pred sameAnswer[a, b: Answer] {
  a.partyOf = b.partyOf
  a.places = b.places
  all g: Guest | sameFacts[g, a, b]
}

// services._settle: from what was sent to what is stored. No old: a first reply.
pred settles[old: lone Answer, form: Form, new: Answer] {
  new.partyOf = form.about
  // Nobody is deleted. Those left out are not coming.
  new.people = old.people + form.named
  // Infants do not come alone.
  new.coming = (some form.attending & kind.Adult implies form.attending else none)
  // Another coming adult takes over from a contact who is not coming.
  (no new.coming or form.asContact in new.coming)
    implies new.contact = form.asContact
    else new.contact in new.coming & kind.Adult
  // Those who are not coming keep the choices they had.
  let kept = old.people - new.coming {
    new.busChoices = (form.bus - kept) + (old.busChoices & kept)
    new.meals = ((Guest - kept) <: form.dish) + (kept <: old.meals)
    new.allergies = ((Guest - kept) <: form.chosen) + (kept <: old.allergies)
    new.other = ((Guest - kept) <: form.text) + (kept <: old.other)
  }
}

// A host who brings in more people than before gives the places they need.
pred givesPlaces[old, new: Answer, editor: Actor] {
  (editor in Admin and needed[new.coming] > larger[old.places, needed[old.coming]])
    implies new.places = needed[new.coming]
    else new.places = old.places
}

pred sameData[prior, nextState: Snapshot] {
  nextState.answers = prior.answers
  nextState.versions = prior.versions
  nextState.usedVersions = prior.usedVersions
  nextState.log = prior.log
}

pred deadlinePasses[prior, nextState: Snapshot] {
  prior.window = Open
  nextState.window = Closed
  sameData[prior, nextState]
}

pred mayEdit[editor: Actor, target: Response, receivedWhen: EditWindow] {
  editor in Admin or (receivedWhen = Open and editor.authorized = target)
}

// receivedWhen is captured by the server on receipt.
// prior is read after the lock is acquired, and can be a later snapshot.
// expected comes from the form originally rendered to the editor.
pred submit[
  prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
  expected: Version, form: Form, result: EditResult
] {
  nextState.window = prior.window
  let target = form.about, current = target.(prior.versions), old = target.(prior.answers) {
    mayEdit[editor, target, receivedWhen] implies {
      expected != current implies {
        result = Conflict
        sameData[prior, nextState]
      } else {
        some settled: Answer {
          settles[old, form, settled]
          givesPlaces[old, settled, editor]
          (editor in GuestSession and not withinRoom[settled.coming, old.coming, old.places]) implies {
            result = TooManyGuests
            sameData[prior, nextState]
          } else sameAnswer[old, settled] implies {
            result = Unchanged
            sameData[prior, nextState]
          } else {
            result = Applied
            some fresh: Version - prior.usedVersions {
              nextState.answers = prior.answers ++ (target -> settled)
              nextState.versions = prior.versions ++ (target -> fresh)
              nextState.usedVersions = prior.usedVersions + fresh
              prior.log in nextState.log
              one (nextState.log - prior.log)
              all event: nextState.log - prior.log {
                event.changedBy = editor
                event.changedResponse = target
                event.previousVersion = current
                event.newVersion = fresh
                event.affected = { g: Guest | not sameFacts[g, old, settled] }
              }
            }
          }
        }
      }
    } else {
      result = Refused
      sameData[prior, nextState]
    }
  }
}

// services.give_places: no part of the answer, so the version stays.
pred givePlaces[prior, nextState: Snapshot, target: Response, given: Int] {
  let old = target.(prior.answers), new = target.(nextState.answers) {
    new.places = given and new.partyOf = target
    all g: Guest | sameFacts[g, old, new]
    nextState.answers = prior.answers ++ (target -> new)
  }
  nextState.window = prior.window
  nextState.versions = prior.versions
  nextState.usedVersions = prior.usedVersions
}

// --- What must hold ----------------------------------------------------------

assert GuestCannotWriteAfterDeadlineOrToAnotherParty {
  all prior, nextState: Snapshot, editor: GuestSession,
      receivedWhen: EditWindow, expected: Version, form: Form, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and (receivedWhen = Closed or editor.authorized != form.about))
    implies (result = Refused and sameData[prior, nextState])
}

assert StaleVersionsCannotOverwriteAnyAnswer {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and expected != form.about.(prior.versions))
    implies (result in Conflict + Refused and sameData[prior, nextState])
}

assert SavedChangeHasFreshVersionAndExactlyOneEvent {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form |
    submit[prior, nextState, editor, receivedWhen, expected, form, Applied]
    implies {
      let target = form.about, fresh = target.(nextState.versions) {
        fresh not in prior.usedVersions
        nextState.usedVersions = prior.usedVersions + fresh
        prior.log in nextState.log
        one (nextState.log - prior.log)
        all event: nextState.log - prior.log |
          event.changedBy = editor and event.changedResponse = target
          and event.previousVersion = expected and event.newVersion = fresh
          and some event.affected and event.affected in party.target
      }
    }
}

assert SavesPreserveOtherParties {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    submit[prior, nextState, editor, receivedWhen, expected, form, result]
    implies all r: Response - form.about |
      r.(nextState.answers) = r.(prior.answers)
      and r.(nextState.versions) = r.(prior.versions)
}

// Sending the reply as it stands changes nothing.
assert NoOpKeepsVersionAndHistory {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    let old = form.about.(prior.answers) |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and expected = form.about.(prior.versions)
      and form.named = old.people and form.attending = old.coming
      and form.asContact = old.contact and form.bus = old.busChoices
      and form.dish = old.meals
      and form.chosen = old.allergies and form.text = old.other
      and (some old.coming implies old.contact in old.coming)
      and (some old.coming implies some old.coming & kind.Adult)
      and mayEdit[editor, form.about, receivedWhen])
    implies (result = Unchanged and sameData[prior, nextState])
}

assert NobodyIsEverDeleted {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    submit[prior, nextState, editor, receivedWhen, expected, form, result]
    implies all r: Response | r.(prior.answers).people in r.(nextState.answers).people
}

assert DroppingOutKeepsChoicesButNotThePlaceInTheLists {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form |
    submit[prior, nextState, editor, receivedWhen, expected, form, Applied]
    implies let old = form.about.(prior.answers), new = form.about.(nextState.answers) |
      all g: old.people - form.attending {
        g not in busList[nextState] + dietList[nextState]
        no x: Allergy | g in allergyList[nextState, x]
        g.(new.meals) = g.(old.meals)
        g in new.busChoices iff g in old.busChoices
        g.(new.allergies) = g.(old.allergies)
        g.(new.other) = g.(old.other)
      }
}

// Whoever comes, an adult among them answers for the party. This holds after
// every save, whatever state the reply was in before.
assert TheContactIsAComingAdultWhenAnybodyComes {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form |
    submit[prior, nextState, editor, receivedWhen, expected, form, Applied]
    implies let new = form.about.(nextState.answers) |
      new.contact.kind = Adult and (some new.coming implies new.contact in new.coming)
}

assert OneMealPerComingAdultAndNothingForInfants {
  all s: Snapshot, g: Guest | let a = g.party.(s.answers) {
    (g in a.coming and g.kind = Adult) implies one g.(a.meals)
    g.kind = Infant implies (no g.(a.meals) and g not in busList[s])
  }
}

// The form sends the reply as it stands, except for the allergies.
pred onlyAllergiesDiffer[old: Answer, form: Form] {
  form.named = old.people and form.attending = old.coming
  form.asContact = old.contact and form.bus = old.busChoices
  form.dish = old.meals and form.text = old.other
  old.contact in old.coming
  form.chosen != old.allergies
}

// Another set for somebody who comes is a change, and the log says for whom.
assert AnAllergyOnlyChangeIsSaved {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    let old = form.about.(prior.answers) |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and expected = form.about.(prior.versions)
      and mayEdit[editor, form.about, receivedWhen]
      and onlyAllergiesDiffer[old, form]
      and (all g: old.people - old.coming | g.(form.chosen) = g.(old.allergies)))
    implies (result = Applied
      and (nextState.log - prior.log).affected
        = { g: old.coming | g.(form.chosen) != g.(old.allergies) })
}

// Those who are not coming keep their set, whatever is sent for them.
assert AllergiesSentForSomebodyNotComingChangeNothing {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    let old = form.about.(prior.answers) |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and expected = form.about.(prior.versions)
      and mayEdit[editor, form.about, receivedWhen]
      and onlyAllergiesDiffer[old, form]
      and (all g: old.coming | g.(form.chosen) = g.(old.allergies)))
    implies (result = Unchanged and sameData[prior, nextState])
}

assert GuestsNeverAddBeyondTheUsualOrWhatAHostAllowed {
  all prior, nextState: Snapshot, editor: GuestSession, receivedWhen: EditWindow,
      expected: Version, form: Form |
    submit[prior, nextState, editor, receivedWhen, expected, form, Applied]
    implies let was = form.about.(prior.answers).coming,
                is = form.about.(nextState.answers).coming,
                given = form.about.(prior.answers).places {
      extras[is] <= larger[plus[2, given], extras[was]]
      companions[is] <= larger[plus[1, given], companions[was]]
      infants[is] <= larger[plus[1, given], infants[was]]
      form.about.(nextState.answers).places = given
    }
}

// Whom a host brings in has a place of their own: the same people may drop out
// and come back, whatever the guest saves in between.
assert BroughtInByAHostMayComeBack {
  all prior, nextState: Snapshot, editor: Admin, receivedWhen: EditWindow,
      expected: Version, form: Form, later: set Guest |
    let old = form.about.(prior.answers), new = form.about.(nextState.answers) |
    (submit[prior, nextState, editor, receivedWhen, expected, form, Applied]
      and withinRoom[old.coming, none, old.places])
    implies withinRoom[new.coming, later, new.places]
}

// Dropped-out guests take no place: within the usual limits is never too many.
assert OnlyThoseWhoComeCount {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form |
    submit[prior, nextState, editor, receivedWhen, expected, form, TooManyGuests]
    implies (editor in GuestSession and not withinUsualLimits[form.attending])
}

// Also what a host allowed beyond the limits can be saved again, or reduced.
assert AGuestMayAlwaysKeepOrReduce {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, form: Form, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, form, result]
      and form.attending in form.about.(prior.answers).coming)
    implies result != TooManyGuests
}

// Deliberately false. The saved bus choice remains when somebody drops out,
// so a bus list must be made from those who are coming.
assert RawBusChoicesWouldAlsoWork {
  all s: Snapshot, r: Response | let a = r.(s.answers) | a.busChoices in a.coming
}

// --- What must be possible ---------------------------------------------------

pred LateGuestThenAdminCorrection {
  some opened, closed, refusedState, corrected: Snapshot,
       guestEditor: GuestSession, adminEditor: Admin, no_: Form {
    let target = guestEditor.authorized, old = target.(opened.answers) {
      no_.about = target
      some old.coming & old.busChoices & old.allergies.Allergy
      no no_.attending
      deadlinePasses[opened, closed]
      let expected = target.(opened.versions) {
        submit[closed, refusedState, guestEditor, closed.window, expected, no_, Refused]
        submit[refusedState, corrected, adminEditor, closed.window, expected, no_, Applied]
      }
    }
  }
}

pred ReceivedBeforeDeadlineProcessedAfter {
  some received, locked, saved: Snapshot, editor: GuestSession, form: Form {
    form.about = editor.authorized
    deadlinePasses[received, locked]
    submit[locked, saved, editor, received.window,
      editor.authorized.(received.versions), form, Applied]
  }
}

pred StaleTabCannotUndoBusChange {
  some opened, saved, conflictState, reloaded: Snapshot,
       editor: GuestSession, busEdit, staleDietEdit, mergedEdit: Form, guest: Guest {
    let target = editor.authorized, initial = target.(opened.answers),
        expected = target.(opened.versions) {
      opened.window = Open
      busEdit.about = target
      staleDietEdit.about = target
      mergedEdit.about = target
      guest in initial.coming
      no initial.busChoices + initial.allergies.Allergy + initial.other.Text
      guest in busEdit.attending & busEdit.bus
      no busEdit.chosen
      no staleDietEdit.bus
      guest in staleDietEdit.attending & staleDietEdit.chosen.Allergy
      guest in mergedEdit.attending & mergedEdit.bus & mergedEdit.chosen.Allergy
      submit[opened, saved, editor, Open, expected, busEdit, Applied]
      submit[saved, conflictState, editor, Open, expected, staleDietEdit, Conflict]
      submit[conflictState, reloaded, editor, Open,
        target.(conflictState.versions), mergedEdit, Applied]
      guest in busList[reloaded] & dietList[reloaded]
    }
  }
}

pred DuplicateAndNoOp {
  some opened, saved, replayed, noOp: Snapshot, editor: GuestSession, form: Form {
    let target = editor.authorized, expected = target.(opened.versions) {
      opened.window = Open
      form.about = target
      submit[opened, saved, editor, Open, expected, form, Applied]
      submit[saved, replayed, editor, Open, expected, form, Conflict]
      submit[replayed, noOp, editor, Open, target.(replayed.versions), form, Unchanged]
    }
  }
}

// Yes, no and yes again: the choices are back, the version is not.
pred YesNoYes {
  some opened, declined, restored, conflictState: Snapshot,
       editor: GuestSession, negative, positive: Form {
    let target = editor.authorized, original = target.(opened.answers),
        expected = target.(opened.versions) {
      opened.window = Open
      some original.coming & original.busChoices
      negative.about = target
      positive.about = target
      no negative.attending
      submit[opened, declined, editor, Open, expected, negative, Applied]
      submit[declined, restored, editor, Open, target.(declined.versions), positive, Applied]
      sameAnswer[target.(restored.answers), original]
      submit[restored, conflictState, editor, Open, expected, negative, Conflict]
    }
  }
}

// The contact drops out, a companion takes over, and an infant still comes.
// Coming back later makes the old contact a guest like the others.
pred ContactHandsOverAndComesBack {
  some opened, handedOver, back: Snapshot, editor: GuestSession, leaves, returns: Form,
       disj first, second, baby: Guest {
    let target = editor.authorized, original = target.(opened.answers) {
      opened.window = Open
      leaves.about = target
      returns.about = target
      baby.kind = Infant
      original.contact = first
      original.coming = first + second + baby
      leaves.asContact = first
      leaves.attending = second + baby
      submit[opened, handedOver, editor, Open, target.(opened.versions), leaves, Applied]
      target.(handedOver.answers).contact = second
      submit[handedOver, back, editor, Open, target.(handedOver.versions), returns, Applied]
      target.(back.answers).coming = first + second + baby
      target.(back.answers).contact = second
    }
  }
}

// Only an infant is left on the form: nobody is coming.
pred InfantLeftAlone {
  some opened, saved: Snapshot, editor: GuestSession, form: Form {
    let target = editor.authorized {
      opened.window = Open
      form.about = target
      some form.attending
      form.attending.kind = Infant
      some target.(opened.answers).coming
      submit[opened, saved, editor, Open, target.(opened.versions), form, Applied]
      no target.(saved.answers).coming
    }
  }
}

pred StaleAdminFormAfterDeadline {
  some opened, saved, conflictState: Snapshot, disj firstAdmin, secondAdmin: Admin, one_, other: Form {
    let target = one_.about, expected = target.(opened.versions) {
      opened.window = Closed
      other.about = target
      submit[opened, saved, firstAdmin, Closed, expected, one_, Applied]
      submit[saved, conflictState, secondAdmin, Closed, expected, other, Conflict]
    }
  }
}

// Two allergies, then only one of them changes.
pred AllergyOnlyChange {
  some opened, saved: Snapshot, editor: GuestSession, form: Form, guest: Guest {
    let target = editor.authorized, old = target.(opened.answers) {
      opened.window = Open
      form.about = target
      onlyAllergiesDiffer[old, form]
      guest in old.coming
      #guest.(old.allergies) = 2
      #guest.(form.chosen) = 1
      submit[opened, saved, editor, Open, target.(opened.versions), form, Applied]
    }
  }
}

// An infant's allergy reaches the kitchen, leaves with the infant and returns.
pred InfantAllergyFollowsTheInfant {
  some opened, without, back: Snapshot, editor: GuestSession, leaves, returns: Form, baby: Guest {
    let target = editor.authorized {
      opened.window = Open
      baby.kind = Infant
      baby in allergyList[opened, Nuts]
      leaves.about = target
      returns.about = target
      baby not in leaves.attending
      baby in returns.attending
      baby.(returns.chosen) = Nuts
      submit[opened, without, editor, Open, target.(opened.versions), leaves, Applied]
      baby not in allergyList[without, Nuts]
      submit[without, back, editor, Open, target.(without.versions), returns, Applied]
      baby in allergyList[back, Nuts]
    }
  }
}

// A first reply with the contact staying at home: a companion takes over.
pred FirstReplyWhereACompanionTakesOver {
  some form: Form, new: Answer {
    settles[none, form, new]
    withinUsualLimits[new.coming]
    form.asContact not in form.attending
    new.contact != form.asContact
    some new.coming & kind.Infant
  }
}

// One drops out, another takes the place, and the first is refused.
pred ReplacedGuestCannotComeBack {
  some opened, dropped, replaced, refusedState: Snapshot, editor: GuestSession,
       leaves, adds, returns: Form, disj first, replacement: Guest {
    let target = editor.authorized, original = target.(opened.answers) {
      opened.window = Open
      leaves.about = target
      adds.about = target
      returns.about = target
      first.kind = Adult and replacement.kind = Adult
      first in original.coming and replacement not in original.people
      withinUsualLimits[original.coming]
      submit[opened, dropped, editor, Open, target.(opened.versions), leaves, Applied]
      first not in target.(dropped.answers).coming
      submit[dropped, replaced, editor, Open, target.(dropped.versions), adds, Applied]
      replacement in target.(replaced.answers).coming
      first in returns.attending and replacement in returns.attending
      submit[replaced, refusedState, editor, Open, target.(replaced.versions), returns, TooManyGuests]
    }
  }
}

// A host allows more than usual. The guest may keep it, but not add to it.
pred HostAllowsMoreThanUsual {
  some opened, allowed, kept, refusedState: Snapshot, admin: Admin, editor: GuestSession,
       allows, same, more: Form {
    let target = editor.authorized {
      opened.window = Open
      allows.about = target
      same.about = target
      more.about = target
      not withinUsualLimits[allows.attending]
      submit[opened, allowed, admin, Open, target.(opened.versions), allows, Applied]
      submit[allowed, kept, editor, Open, target.(allowed.versions), same, Unchanged]
      target.(kept.answers).coming in more.attending
      submit[kept, refusedState, editor, Open, target.(kept.versions), more, TooManyGuests]
    }
  }
}

// A host gives a place, and the guest adds one more with the form as it was.
pred AGivenPlaceIsUsed {
  some opened, given, saved: Snapshot, editor: GuestSession, more: Form {
    let target = editor.authorized, original = target.(opened.answers) {
      opened.window = Open
      original.places = 0
      more.about = target
      original.coming in more.attending
      not withinUsualLimits[more.attending]
      givePlaces[opened, given, target, 1]
      submit[given, saved, editor, Open, target.(opened.versions), more, Applied]
    }
  }
}

// An edge: a host has taken back the places of some who still come. They stay,
// but one who drops out cannot come back.
pred TakenBackPlaceIsLostAfterADropOut {
  some allowed, dropped, refusedState: Snapshot, editor: GuestSession,
       leaves, returns: Form, guest: Guest {
    let target = editor.authorized, original = target.(allowed.answers) {
      allowed.window = Open
      leaves.about = target
      returns.about = target
      not withinUsualLimits[original.coming]
      original.places = 0
      guest in original.coming
      leaves.attending = original.coming - guest
      submit[allowed, dropped, editor, Open, target.(allowed.versions), leaves, Applied]
      returns.attending = original.coming
      submit[dropped, refusedState, editor, Open, target.(dropped.versions), returns, TooManyGuests]
    }
  }
}

run LateGuestThenAdminCorrection for 5
run ReceivedBeforeDeadlineProcessedAfter for 5
run StaleTabCannotUndoBusChange for 5
run DuplicateAndNoOp for 5
run YesNoYes for 5
run ContactHandsOverAndComesBack for 5
run InfantLeftAlone for 5
run StaleAdminFormAfterDeadline for 5
run AllergyOnlyChange for 5
run InfantAllergyFollowsTheInfant for 5
run FirstReplyWhereACompanionTakesOver for 5
run ReplacedGuestCannotComeBack for 5
run HostAllowsMoreThanUsual for 5
run AGivenPlaceIsUsed for 5
run TakenBackPlaceIsLostAfterADropOut for 5
check GuestCannotWriteAfterDeadlineOrToAnotherParty for 5
check StaleVersionsCannotOverwriteAnyAnswer for 5
check SavedChangeHasFreshVersionAndExactlyOneEvent for 5
check SavesPreserveOtherParties for 5
check NoOpKeepsVersionAndHistory for 5
check NobodyIsEverDeleted for 5
check DroppingOutKeepsChoicesButNotThePlaceInTheLists for 5
check TheContactIsAComingAdultWhenAnybodyComes for 5
check OneMealPerComingAdultAndNothingForInfants for 5
check AnAllergyOnlyChangeIsSaved for 5
check AllergiesSentForSomebodyNotComingChangeNothing for 5
check GuestsNeverAddBeyondTheUsualOrWhatAHostAllowed for 5
check BroughtInByAHostMayComeBack for 5
check OnlyThoseWhoComeCount for 5
check AGuestMayAlwaysKeepOrReduce for 5
check RawBusChoicesWouldAlsoWork for 5
