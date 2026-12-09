# Withdrawal is orthogonal to RSVP status

A host can retire an invitation without rewriting its RSVP answer. Withdrawal is a separate fact from unanswered / pending / confirmed / declined / not-approved, so restore can return the same RSVP state to live counts and catering. We rejected modeling withdrawn as another invitation status because that status already means RSVP state, and collapsing the two would lose or invent answers on restore.
