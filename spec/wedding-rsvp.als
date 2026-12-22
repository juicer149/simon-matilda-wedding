/* Changes to saved replies, as rsvp/services.py makes them: per-person status,
   handing over the contact, infants, stale forms, the deadline and the log.
   Not modelled: a first reply, addresses and mails, guest limits, free text.

   Last run in full with Alloy 6.2.0 (see the commands at the end):
     java -jar alloy.jar exec -f -o <folder> spec/wedding-rsvp.als
   Every run has an instance and every check holds, except the deliberately
   false RawBusChoicesWouldAlsoWork, which has a counterexample. */
module wedding_rsvp

sig Response {}

abstract sig Kind {}
one sig Adult, Infant extends Kind {}

sig Guest { party: one Response, kind: one Kind }
// Abstract identities for opaque UUIDs. Values have no order.
sig Version {}

abstract sig Meal {}
one sig Meat, Fish, Vegetarian extends Meal {}

abstract sig EditWindow {}
one sig Open, Closed extends EditWindow {}

abstract sig Actor {}
sig GuestSession extends Actor { authorized: one Response }
sig Admin extends Actor {}

abstract sig EditResult {}
one sig Applied, Unchanged, Refused, Conflict extends EditResult {}

// A reply as stored. Those in people but not in coming are "not coming".
sig Answer {
  partyOf: one Response,
  people: some Guest,
  coming: set Guest,
  contact: one Guest,
  busChoices: set Guest,
  meals: Guest -> lone Meal,
  dietChoices: set Guest
} {
  people in party.partyOf
  coming + contact + busChoices + dietChoices + meals.Meal in people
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
  diet: set Guest
} {
  named in party.about
  attending + asContact + bus + diet + dish.Meal in named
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

fun dietList[s: Snapshot]: set Guest {
  { g: Guest | let a = g.party.(s.answers) | g in a.coming & a.dietChoices }
}

pred sameFacts[g: Guest, a, b: Answer] {
  g in a.people iff g in b.people
  g in a.coming iff g in b.coming
  g = a.contact iff g = b.contact
  g in a.busChoices iff g in b.busChoices
  g in a.dietChoices iff g in b.dietChoices
  g.(a.meals) = g.(b.meals)
}

pred sameAnswer[a, b: Answer] {
  a.partyOf = b.partyOf
  all g: Guest | sameFacts[g, a, b]
}

// services._settle: from what was sent to what is stored.
pred settles[old: Answer, form: Form, new: Answer] {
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
    new.dietChoices = (form.diet - kept) + (old.dietChoices & kept)
    new.meals = ((Guest - kept) <: form.dish) + (kept <: old.meals)
  }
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
          sameAnswer[old, settled] implies {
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
      and form.dish = old.meals and form.diet = old.dietChoices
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
        g.(new.meals) = g.(old.meals)
        g in new.busChoices iff g in old.busChoices
        g in new.dietChoices iff g in old.dietChoices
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
      some old.coming & old.busChoices & old.dietChoices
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
      no initial.busChoices + initial.dietChoices
      guest in busEdit.attending & busEdit.bus
      no busEdit.diet
      no staleDietEdit.bus
      guest in staleDietEdit.attending & staleDietEdit.diet
      guest in mergedEdit.attending & mergedEdit.bus & mergedEdit.diet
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

run LateGuestThenAdminCorrection for 5
run ReceivedBeforeDeadlineProcessedAfter for 5
run StaleTabCannotUndoBusChange for 5
run DuplicateAndNoOp for 5
run YesNoYes for 5
run ContactHandsOverAndComesBack for 5
run InfantLeftAlone for 5
run StaleAdminFormAfterDeadline for 5
check GuestCannotWriteAfterDeadlineOrToAnotherParty for 5
check StaleVersionsCannotOverwriteAnyAnswer for 5
check SavedChangeHasFreshVersionAndExactlyOneEvent for 5
check SavesPreserveOtherParties for 5
check NoOpKeepsVersionAndHistory for 5
check NobodyIsEverDeleted for 5
check DroppingOutKeepsChoicesButNotThePlaceInTheLists for 5
check TheContactIsAComingAdultWhenAnybodyComes for 5
check OneMealPerComingAdultAndNothingForInfants for 5
check RawBusChoicesWouldAlsoWork for 5
