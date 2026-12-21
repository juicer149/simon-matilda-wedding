module wedding_rsvp

sig Response {}
sig Guest { party: one Response }
// Abstract identities for opaque UUIDs. Values have no order.
sig Version {}

abstract sig Meal {}
one sig Meat, Fish, Vegetarian extends Meal {}

abstract sig Status {}
one sig Coming, Declined extends Status {}

abstract sig EditWindow {}
one sig Open, Closed extends EditWindow {}

abstract sig Actor {}
sig GuestSession extends Actor { authorized: one Response }
sig Admin extends Actor {}

abstract sig EditResult {}
one sig Applied, Unchanged, Refused, Conflict extends EditResult {}

sig Answer {
  partyOf: one Response,
  status: one Status,
  busChoices: set Guest,
  meals: Guest -> lone Meal,
  dietChoices: set Guest
} {
  busChoices + dietChoices in party.partyOf
  status = Coming implies meals.Meal = party.partyOf
  status = Declined implies no meals
}

sig EditEvent {
  changedBy: one Actor,
  changedResponse: one Response,
  previousVersion: one Version,
  newVersion: one Version,
  previousStatus: one Status,
  newStatus: one Status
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
  { g: Guest | let a = g.party.(s.answers) |
    a.status = Coming and g in a.busChoices }
}

fun dietList[s: Snapshot]: set Guest {
  { g: Guest | let a = g.party.(s.answers) |
    a.status = Coming and g in a.dietChoices }
}

pred sameAnswer[a, b: Answer] {
  a.partyOf = b.partyOf
  a.status = b.status
  a.busChoices = b.busChoices
  a.dietChoices = b.dietChoices
  a.meals = b.meals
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
  expected: Version, proposal: Answer, result: EditResult
] {
  nextState.window = prior.window
  let target = proposal.partyOf, current = target.(prior.versions) {
    mayEdit[editor, target, receivedWhen] implies {
      expected != current implies {
        result = Conflict
        sameData[prior, nextState]
      } else {
        sameAnswer[target.(prior.answers), proposal] implies {
          result = Unchanged
          sameData[prior, nextState]
        } else {
          result = Applied
          some fresh: Version - prior.usedVersions {
            nextState.answers = prior.answers ++ (target -> proposal)
            nextState.versions = prior.versions ++ (target -> fresh)
            nextState.usedVersions = prior.usedVersions + fresh
            prior.log in nextState.log
            one (nextState.log - prior.log)
            all event: nextState.log - prior.log {
              event.changedBy = editor
              event.changedResponse = target
              event.previousVersion = current
              event.newVersion = fresh
              event.previousStatus = target.(prior.answers).status
              event.newStatus = proposal.status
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

assert GuestCannotWriteAfterDeadlineOrToAnotherParty {
  all prior, nextState: Snapshot, editor: GuestSession,
      receivedWhen: EditWindow, expected: Version, proposal: Answer, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, proposal, result]
      and (receivedWhen = Closed or editor.authorized != proposal.partyOf))
    implies (result = Refused and sameData[prior, nextState])
}

assert StaleVersionsCannotOverwriteAnyAnswer {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, proposal, result]
      and expected != proposal.partyOf.(prior.versions))
    implies (result in Conflict + Refused and sameData[prior, nextState])
}

assert SavedChangeHasFreshVersionAndExactlyOneEvent {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer |
    submit[prior, nextState, editor, receivedWhen, expected, proposal, Applied]
    implies {
      let target = proposal.partyOf, fresh = proposal.partyOf.(nextState.versions) {
        target.(nextState.answers) = proposal
        fresh not in prior.usedVersions
        nextState.usedVersions = prior.usedVersions + fresh
        prior.log in nextState.log
        one (nextState.log - prior.log)
        all event: nextState.log - prior.log |
          event.changedBy = editor and event.changedResponse = target
          and event.previousVersion = expected and event.newVersion = fresh
          and event.previousStatus = target.(prior.answers).status
          and event.newStatus = proposal.status
      }
    }
}

assert SavesPreserveOtherParties {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer, result: EditResult |
    submit[prior, nextState, editor, receivedWhen, expected, proposal, result]
    implies all r: Response - proposal.partyOf |
      r.(nextState.answers) = r.(prior.answers)
      and r.(nextState.versions) = r.(prior.versions)
}

assert NoOpKeepsVersionAndHistory {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer, result: EditResult |
    (submit[prior, nextState, editor, receivedWhen, expected, proposal, result]
      and expected = proposal.partyOf.(prior.versions)
      and sameAnswer[proposal, proposal.partyOf.(prior.answers)]
      and mayEdit[editor, proposal.partyOf, receivedWhen])
    implies (result = Unchanged and sameData[prior, nextState])
}

assert DeclinedPartiesDisappearFromPlanning {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer |
    (submit[prior, nextState, editor, receivedWhen, expected, proposal, Applied]
      and proposal.status = Declined)
    implies no (party.(proposal.partyOf) & (busList[nextState] + dietList[nextState]))
}

// Deliberately false. The saved bus choice can remain after a decline.
assert RawBusChoicesWouldAlsoWork {
  all prior, nextState: Snapshot, editor: Actor, receivedWhen: EditWindow,
      expected: Version, proposal: Answer |
    (submit[prior, nextState, editor, receivedWhen, expected, proposal, Applied]
      and proposal.status = Declined)
    implies no proposal.busChoices
}

pred LateGuestThenAdminCorrection {
  some opened, closed, refusedState, corrected: Snapshot,
       guestEditor: GuestSession, adminEditor: Admin, updated: Answer {
    let target = guestEditor.authorized, old = target.(opened.answers) {
      updated.partyOf = target
      old.status = Coming
      some old.busChoices & old.dietChoices
      updated.status = Declined
      updated.busChoices = old.busChoices
      updated.dietChoices = old.dietChoices
      deadlinePasses[opened, closed]
      let expected = target.(opened.versions) {
        submit[closed, refusedState, guestEditor, closed.window, expected, updated, Refused]
        submit[refusedState, corrected, adminEditor, closed.window, expected, updated, Applied]
        some refusedState.log
      }
    }
  }
}

pred ReceivedBeforeDeadlineProcessedAfter {
  some received, locked, saved: Snapshot, editor: GuestSession, proposal: Answer {
    proposal.partyOf = editor.authorized
    deadlinePasses[received, locked]
    submit[locked, saved, editor, received.window,
      editor.authorized.(received.versions), proposal, Applied]
  }
}

pred StaleTabCannotUndoBusChange {
  some opened, saved, conflictState, reloaded: Snapshot,
       editor: GuestSession, busEdit, staleDietEdit, mergedEdit: Answer, guest: Guest {
    let target = editor.authorized, initial = target.(opened.answers),
        expected = target.(opened.versions) {
      opened.window = Open
      busEdit.partyOf = target
      staleDietEdit.partyOf = target
      mergedEdit.partyOf = target
      guest.party = target
      initial.status = Coming
      no initial.busChoices + initial.dietChoices
      busEdit.status = Coming
      busEdit.busChoices = guest
      no busEdit.dietChoices
      staleDietEdit.status = Coming
      no staleDietEdit.busChoices
      staleDietEdit.dietChoices = guest
      mergedEdit.status = Coming
      mergedEdit.busChoices = guest
      mergedEdit.dietChoices = guest
      submit[opened, saved, editor, Open, expected, busEdit, Applied]
      submit[saved, conflictState, editor, Open, expected, staleDietEdit, Conflict]
      submit[conflictState, reloaded, editor, Open,
        target.(conflictState.versions), mergedEdit, Applied]
      guest in busList[reloaded] & dietList[reloaded]
    }
  }
}

pred DuplicateAndNoOp {
  some opened, saved, replayed, noOp: Snapshot, editor: GuestSession, update: Answer {
    let target = editor.authorized, expected = target.(opened.versions) {
      opened.window = Open
      update.partyOf = target
      submit[opened, saved, editor, Open, expected, update, Applied]
      submit[saved, replayed, editor, Open, expected, update, Conflict]
      submit[replayed, noOp, editor, Open, target.(replayed.versions), update, Unchanged]
    }
  }
}

pred RestoredContentStillHasNewVersion {
  some opened, declined, restored, conflictState: Snapshot,
       editor: GuestSession, negative: Answer {
    let target = editor.authorized, original = target.(opened.answers),
        expected = target.(opened.versions) {
      opened.window = Open
      original.status = Coming
      negative.status = Declined
      negative.partyOf = target
      submit[opened, declined, editor, Open, expected, negative, Applied]
      submit[declined, restored, editor, Open, target.(declined.versions), original, Applied]
      target.(restored.answers) = original
      submit[restored, conflictState, editor, Open, expected, negative, Conflict]
    }
  }
}

pred StaleAdminFormAfterDeadline {
  some opened, saved, conflictState: Snapshot, disj firstAdmin, secondAdmin: Admin, proposal: Answer {
    let target = proposal.partyOf, expected = target.(opened.versions) {
      opened.window = Closed
      submit[opened, saved, firstAdmin, Closed, expected, proposal, Applied]
      submit[saved, conflictState, secondAdmin, Closed, expected, target.(opened.answers), Conflict]
    }
  }
}

assert ExactlyOneMealPerAttendingGuest {
  all s: Snapshot, g: Guest | let a = g.party.(s.answers) |
    (a.status = Coming implies one g.(a.meals)) and
    (a.status = Declined implies no g.(a.meals))
}

check ExactlyOneMealPerAttendingGuest for 5
run LateGuestThenAdminCorrection for 5
run ReceivedBeforeDeadlineProcessedAfter for 5
run StaleTabCannotUndoBusChange for 5
run DuplicateAndNoOp for 5
run RestoredContentStillHasNewVersion for 5
run StaleAdminFormAfterDeadline for 5
check GuestCannotWriteAfterDeadlineOrToAnotherParty for 5
check StaleVersionsCannotOverwriteAnyAnswer for 5
check SavedChangeHasFreshVersionAndExactlyOneEvent for 5
check SavesPreserveOtherParties for 5
check NoOpKeepsVersionAndHistory for 5
check DeclinedPartiesDisappearFromPlanning for 5
check RawBusChoicesWouldAlsoWork for 5
