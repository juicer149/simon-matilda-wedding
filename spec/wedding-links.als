/* Addresses, personal links and the browsers that have opened them, as
   rsvp/services.py, rsvp/links.py and rsvp/views.py handle them, step by step.

   Policy.rules says which rules are in force. The code has all six (see today);
   three were built later than the others (see firstThree). A mail stays in its
   inbox for ever.

   Two kinds of commands. A run plays a story from an empty site, in up to seven
   steps. Most checks are inductive: from any well formed state, one step keeps
   the property, so it holds after any number of steps (within the number of
   replies, addresses and keys given). What they assume holds on the empty site.

   Not modelled: the deadline, form versions, the limit of mails per hour,
   mails that fail, the signature on a link and who knows the guest code.

   Run with Alloy 6.2.0:
     java -jar alloy.jar exec -f -s glucose -o <folder> spec/wedding-links.als
   Every run has an instance and every check holds. */
module wedding_links
open util/ordering[Key] as keys

sig Address {}
sig Key {}                        // Submission.link_key
sig Reply {
  var email: lone Address,        // none: nobody has replied yet
  var pending: lone Address,      // pending_email
  var key: lone Key
}
sig Browser {
  reads: set Address,             // the inboxes its user can open
  var session: Reply -> Key       // what links.attach remembered
}
one sig Mail {
  var link: Address -> Reply -> Key,    // links.url(reply)
  var ask: Address -> Reply -> Key      // links.url(reply, for_pending_email=True)
}
var sig Used in Key {}

abstract sig Rule {}
one sig
  HostCorrectionReplacesKey,      // a host's new address gives a new key and mail
  ReplaceLinkForgetsPending,      // a new link also drops the waiting address
  AttachOnlyAfterConfirm,         // no session if the address turns out to be taken
  TakenAddressEndsItsAsks,        // an ask link is dead once another reply has the address
  OneAskPerAddress,               // the latest to ask for an address is the only one
  ConfirmReplacesKey              // the guest's own confirmed change gives a new key
extends Rule {}
one sig Policy { rules: set Rule }

pred on[r: Rule] { r in Policy.rules }

// --- What a link opens (links.open_token) ------------------------------------

pred askWorks[a: Address, r: Reply] {
  some r.key and a -> r -> r.key in Mail.ask and a in r.pending + r.email
  on[TakenAddressEndsItsAsks] implies no (email.a - r)
}

pred linkWorks[a: Address, r: Reply] {
  some r.key and a -> r -> r.key in Mail.link
}

// The replies that some link in this inbox opens now.
fun opens[a: Address]: set Reply { { r: Reply | linkWorks[a, r] or askWorks[a, r] } }

pred sees[b: Browser, r: Reply] { some r.key and r -> r.key in b.session }

// --- Steps ---------------------------------------------------------------

pred attach[b: Browser, r: Reply, k: Key] {
  session' = session - (b -> Reply -> Key) + (b -> r -> k)
}

// Keys are taken in order: which unused one a reply gets is of no interest.
pred unused[k: Key] { k = keys/min[Key - Used] }

// services.create and the confirmation mail.
pred create[b: Browser, r: Reply, a: Address] {
  no r.email
  a not in Reply.email
  some k: Key {
    unused[k]
    Used' = Used + k
    key' = key + r -> k
    Mail.link' = Mail.link + a -> r -> k
    attach[b, r, k]
  }
  email' = email + r -> a
  pending' = pending
  Mail.ask' = Mail.ask
}

// The address has replied, or somebody asks for the link: the same link again.
pred mailAgain[a: Address] {
  some email.a
  Mail.link' = Mail.link + a -> email.a -> (email.a).key
  Mail.ask' = Mail.ask and email' = email and pending' = pending and key' = key
  session' = session and Used' = Used
}

// A guest saves with another address than the reply has. The form is filled in
// with the waiting address, so every later save asks for it again.
pred ask[b: Browser, r: Reply, a: Address] {
  sees[b, r]
  a != r.email
  on[OneAskPerAddress]
    implies pending' = (pending - (Reply -> a)) ++ (r -> a)
    else pending' = pending ++ (r -> a)
  a in Reply.email implies {           // views._tell_owner
    Mail.link' = Mail.link + a -> email.a -> (email.a).key
    Mail.ask' = Mail.ask
  } else {
    Mail.ask' = Mail.ask + a -> r -> r.key
    Mail.link' = Mail.link
  }
  email' = email and key' = key and session' = session and Used' = Used
}

// A guest types the current address again.
pred cancel[b: Browser, r: Reply] {
  sees[b, r]
  some r.pending
  pending' = pending - r -> Address
  email' = email and key' = key and session' = session and Used' = Used
  Mail.link' = Mail.link and Mail.ask' = Mail.ask
}

// The button behind the link in the mail to a new address.
pred confirm[b: Browser, r: Reply, a: Address] {
  a in b.reads
  askWorks[a, r]
  r.pending = a
  some (email.a - r) implies {         // services.AlreadyReplied
    email' = email and pending' = pending and key' = key and Used' = Used
    Mail.link' = Mail.link and Mail.ask' = Mail.ask
    on[AttachOnlyAfterConfirm] implies session' = session else attach[b, r, r.key]
  } else {
    email' = email ++ r -> a
    pending' = pending - r -> Address
    Mail.ask' = Mail.ask
    on[ConfirmReplacesKey] implies {
      some k: Key {
        unused[k]
        Used' = Used + k
        key' = key ++ r -> k
        Mail.link' = Mail.link + a -> r -> k
        attach[b, r, k]
      }
    } else {
      Used' = Used and key' = key and Mail.link' = Mail.link
      attach[b, r, r.key]
    }
  }
}

// Somebody opens a link from a mail they can read.
pred open_[b: Browser, r: Reply, a: Address] {
  a in b.reads
  linkWorks[a, r] or (askWorks[a, r] and r.email = a)
  attach[b, r, r.key]
  email' = email and pending' = pending and key' = key and Used' = Used
  Mail.link' = Mail.link and Mail.ask' = Mail.ask
}

// services.change by a host, with another address.
pred hostCorrects[r: Reply, a: Address] {
  some r.email
  a not in Reply.email
  email' = email ++ r -> a
  pending' = pending - r -> Address
  on[HostCorrectionReplacesKey] implies {
    some k: Key {
      unused[k]
      Used' = Used + k
      key' = key ++ r -> k
      Mail.link' = Mail.link + a -> r -> k
    }
  } else {
    Used' = Used and key' = key and Mail.link' = Mail.link
  }
  session' = session and Mail.ask' = Mail.ask
}

// services.replace_link and its mail.
pred hostReplaces[r: Reply] {
  some r.email
  some k: Key {
    unused[k]
    Used' = Used + k
    key' = key ++ r -> k
    Mail.link' = Mail.link + r.email -> r -> k
  }
  on[ReplaceLinkForgetsPending]
    implies pending' = pending - r -> Address
    else pending' = pending
  email' = email and session' = session and Mail.ask' = Mail.ask
}

pred nothing {
  email' = email and pending' = pending and key' = key and Used' = Used
  session' = session and Mail.link' = Mail.link and Mail.ask' = Mail.ask
}

pred step {
  nothing
  or (some b: Browser, r: Reply, a: Address |
    create[b, r, a] or ask[b, r, a] or confirm[b, r, a] or open_[b, r, a])
  or (some b: Browser, r: Reply | cancel[b, r])
  or (some a: Address | mailAgain[a])
  or (some r: Reply, a: Address | hostCorrects[r, a])
  or (some r: Reply | hostReplaces[r])
}

// A site that opens empty and is then used.
pred traces {
  no email and no pending and no key and no session and no Used
  no Mail.link and no Mail.ask
  always step
}

// --- What must hold ----------------------------------------------------------

pred today { Policy.rules = Rule }
pred unfixed { no Policy.rules }     // before any of them was built
pred firstThree { Policy.rules = HostCorrectionReplacesKey + ReplaceLinkForgetsPending + AttachOnlyAfterConfirm }

// What every reachable state looks like, whatever the rules.
pred wellFormed {
  all a: Address | lone email.a          // the database: one reply per address
  all r: Reply | some r.key iff some r.email
  all r: Reply | some r.pending implies some r.email
  all k: Key | lone key.k                // no two replies share a key
  all b: Browser | lone b.session
  Reply.key in Used
  Reply.(Address.(Mail.link)) + Reply.(Address.(Mail.ask)) + Reply.(Browser.session) in Used
}

// A personal link that works lies only with the reply's own address.
pred linksAtOwnAddress {
  all a: Address, r: Reply | linkWorks[a, r] implies a = r.email
}

pred oneAsker { all a: Address | lone pending.a }

pred onlyItsOwnAddresses {
  all a: Address, r: Reply | r in opens[a] implies a in r.email + r.pending
}

pred oneActiveLinkPerAddress { all a: Address | lone opens[a] }

// Also shows the database rule under today's code.
assert WellFormedIsKept {
  (wellFormed and step) implies after wellFormed
}

assert OnlyItsOwnAddressesOpenAReply {
  (on[HostCorrectionReplacesKey] and on[ConfirmReplacesKey]
    and wellFormed and linksAtOwnAddress and step)
  implies after (linksAtOwnAddress and onlyItsOwnAddresses)
}

// The decided rule. One reply per address and one key per reply are not enough
// for it: see the runs ...IsNeeded.
assert OneActiveLinkPerAddress {
  (today and wellFormed and linksAtOwnAddress and oneAsker and step)
  implies after (linksAtOwnAddress and oneAsker and oneActiveLinkPerAddress)
}

// The decided rule: whoever had the old link is out, browsers and all.
assert HostCorrectionShutsEverybodyOut {
  all r: Reply, a: Address |
    (on[HostCorrectionReplacesKey] and wellFormed and hostCorrects[r, a])
    implies after {
      no b: Browser | sees[b, r]
      all x: Address - a | r not in opens[x]
    }
}

// The same when the guest corrects it: only the browser that confirmed is in.
assert ConfirmationShutsEverybodyElseOut {
  all b: Browser, r: Reply, a: Address |
    (on[ConfirmReplacesKey] and wellFormed and confirm[b, r, a] and no (email.a - r))
    implies after {
      all x: Browser | sees[x, r] iff x = b
      all x: Address - a | r not in opens[x]
    }
}

assert ARefusedAddressGivesNoAccess {
  all b: Browser, r: Reply, a: Address |
    (on[AttachOnlyAfterConfirm] and wellFormed
      and confirm[b, r, a] and some (email.a - r))
    implies all x: Reply | sees[b, x] iff after sees[b, x]
}

assert NoWaitingAddressSurvivesANewLink {
  all r: Reply |
    (on[ReplaceLinkForgetsPending] and hostReplaces[r]) implies after no r.pending
}

// The same two properties for the code as it is, from an empty site.
assert TodayOneActiveLinkPerAddress {
  (today and traces) implies always oneActiveLinkPerAddress
}
assert TodayOnlyItsOwnAddressesOpenAReply {
  (today and traces) implies always onlyItsOwnAddresses
}

// --- What goes wrong without the rules --------------------------------------

// Somebody mistypes their address. A host corrects it. The stranger who got
// the confirmation opens the link and reads the reply.
pred StrangerKeepsAccessWithoutReplacement {
  traces
  unfixed
  some disj guest, stranger: Browser, r: Reply, disj typo, right: Address {
    guest.reads = right
    stranger.reads = typo
    create[guest, r, typo]
    after (hostCorrects[r, right]
      and after (open_[stranger, r, typo] and after sees[stranger, r]))
  }
}

// The same story with the rule: the guest is in again, the stranger not.
pred StrangerIsShutOutByTheReplacement {
  traces
  today
  some disj guest, stranger: Browser, r: Reply, disj typo, right: Address {
    guest.reads = right
    stranger.reads = typo
    create[guest, r, typo]
    after open_[stranger, r, typo]
    after after (hostCorrects[r, right]
      and after (not sees[stranger, r] and open_[guest, r, right]
        and after (sees[guest, r] and always not sees[stranger, r])))
  }
}

// The guest corrects the typo themselves, before ConfirmReplacesKey.
pred StrangerKeepsAccessAfterTheGuestsOwnChange {
  traces
  firstThree
  some disj guest, stranger: Browser, r: Reply, disj typo, right: Address {
    guest.reads = right
    stranger.reads = typo
    create[guest, r, typo]
    eventually (r.email = right and open_[stranger, r, typo])
    always all a: Address | not hostCorrects[r, a]
  }
}

// An address that was mistyped once ends up with links to two replies.
pred OldAddressOpensTwoReplies {
  traces
  firstThree
  some disj r1, r2: Reply, x, y: Address {
    x != y
    eventually (r1.email = y and r2.email = x)
    eventually opens[x] = r1 + r2
    always not hostCorrects[r1, y]
  }
}

// Somebody else replies with an address that waits for confirmation. It then
// holds two links, and the refused button still lets it into the other reply.
pred PendingAddressTakenInTheMeantime {
  traces
  unfixed
  some disj first, second: Browser, disj r1, r2: Reply, disj own, wanted: Address {
    first.reads = own
    second.reads = wanted
    eventually (ask[first, r1, wanted] and after eventually (
      create[second, r2, wanted] and after (
        opens[wanted] = r1 + r2 and confirm[second, r1, wanted]
        and after (r1.email = own and sees[second, r1]))))
  }
}

pred TwoRepliesWaitForOneAddress {
  traces
  firstThree
  some disj r1, r2: Reply, a: Address |
    eventually (r1.pending = a and r2.pending = a and opens[a] = r1 + r2)
}

// The waiting address is a typo. A host replaces the link to be safe, the guest
// saves something else from the new one, and the stranger gets a new link.
pred NewLinkThenTheNextSaveMailsTheStrangerAgain {
  traces
  unfixed
  some disj guest, stranger: Browser, r: Reply, disj own, typo: Address {
    guest.reads = own
    stranger.reads = typo
    create[guest, r, own]
    after (ask[guest, r, typo] and after (hostReplaces[r] and after (
      not askWorks[typo, r] and open_[guest, r, own] and after (
        ask[guest, r, typo] and after (
          askWorks[typo, r] and confirm[stranger, r, typo]
          and after (r.email = typo and sees[stranger, r]))))))
  }
}

// --- What must still be possible --------------------------------------------

// An ordinary change of address works from end to end.
pred OrdinaryChangeOfAddress {
  traces
  today
  some b: Browser, r: Reply, disj old, new: Address {
    b.reads = old + new
    create[b, r, old]
    after (ask[b, r, new] and after (confirm[b, r, new] and after (
      r.email = new and sees[b, r] and r in opens[new] and r not in opens[old])))
  }
}

// Each of these is needed for one active link per address: all the others are
// not enough without it.
pred needed[x: Rule] {
  traces
  Policy.rules = Rule - x
  eventually some a: Address | not lone opens[a]
}
pred TakenAddressEndsItsAsksIsNeeded { needed[TakenAddressEndsItsAsks] }
pred OneAskPerAddressIsNeeded { needed[OneAskPerAddress] }
pred ConfirmReplacesKeyIsNeeded { needed[ConfirmReplacesKey] }
pred HostCorrectionReplacesKeyIsNeeded { needed[HostCorrectionReplacesKey] }

run StrangerKeepsAccessWithoutReplacement for 3 but 1 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run StrangerIsShutOutByTheReplacement for 3 but 1 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run StrangerKeepsAccessAfterTheGuestsOwnChange for 3 but 1 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run OldAddressOpensTwoReplies for 3 but 2 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run PendingAddressTakenInTheMeantime for 3 but 2 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run TwoRepliesWaitForOneAddress for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps
run NewLinkThenTheNextSaveMailsTheStrangerAgain for 3 but 1 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run OrdinaryChangeOfAddress for 3 but 1 Reply, 2 Address, 2 Browser, 4 Key, 1..7 steps
run TakenAddressEndsItsAsksIsNeeded for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps
run OneAskPerAddressIsNeeded for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps
run ConfirmReplacesKeyIsNeeded for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps
run HostCorrectionReplacesKeyIsNeeded for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps

check TodayOneActiveLinkPerAddress for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps
check TodayOnlyItsOwnAddressesOpenAReply for 3 but 2 Reply, 3 Address, 2 Browser, 4 Key, 1..7 steps

// Inductive: two states are enough.
check WellFormedIsKept for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check OnlyItsOwnAddressesOpenAReply for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check OneActiveLinkPerAddress for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check ConfirmationShutsEverybodyElseOut for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check HostCorrectionShutsEverybodyOut for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check ARefusedAddressGivesNoAccess for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
check NoWaitingAddressSurvivesANewLink for 3 but 3 Reply, 4 Address, 3 Browser, 6 Key, 2 steps
