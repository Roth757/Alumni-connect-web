// Feature #1: Alumni Directory + Verified Connections

Enum user_role {
  student
  alumni
  staff
  admin
  moderator
}

Enum approval_status {
  pending
  approved
  rejected
}

Enum directory_visibility {
  public
  alumni
  private
}

Enum connection_request_status {
  pending
  accepted
  declined
  canceled
}

Table users {
  id bigint [pk, increment]
  username varchar(50) [not null, unique]
  email varchar(255) [not null, unique]
  password_hash varchar(255) [not null]
  first_name varchar(100) [not null]
  last_name varchar(100) [not null]
  role user_role [not null, default: 'student']
  is_active boolean [not null, default: true]
  created_at datetime [not null]
  updated_at datetime [not null]

  indexes {
    (first_name)
    (last_name)
    (username)
    (email)
  }
}

Table programs {
  id bigint [pk, increment]
  code varchar(30) [not null, unique]
  name varchar(120) [not null, unique]
  is_active boolean [not null, default: true]
  created_at datetime [not null]
}

Table profiles {
  id bigint [pk, increment]
  user_id bigint [not null, unique, ref: > users.id]
  program_id bigint [ref: > programs.id]
  graduation_year int
  current_occupation varchar(120)
  contact_email varchar(255)
  contact_phone varchar(40)
  bio text
  approval_status approval_status [not null, default: 'pending']
  approved_by_user_id bigint [ref: > users.id]
  approved_at datetime
  rejection_reason text
  directory_visibility directory_visibility [not null, default: 'alumni']
  created_at datetime [not null]
  updated_at datetime [not null]

  indexes {
    (approval_status, directory_visibility)
    (program_id)
    (graduation_year)
    (current_occupation)
  }
}

Table profile_approval_audit {
  id bigint [pk, increment]
  profile_id bigint [not null, ref: > profiles.id]
  reviewer_user_id bigint [not null, ref: > users.id]
  decision approval_status [not null, note: 'Use approved/rejected']
  decision_note text
  decided_at datetime [not null]

  indexes {
    (profile_id, decided_at)
  }
}

Table connection_requests {
  id bigint [pk, increment]
  requester_profile_id bigint [not null, ref: > profiles.id]
  recipient_profile_id bigint [not null, ref: > profiles.id]
  message text
  status connection_request_status [not null, default: 'pending']
  requested_at datetime [not null]
  responded_at datetime
  responded_by_profile_id bigint [ref: > profiles.id]
  canceled_at datetime

  indexes {
    (requester_profile_id, recipient_profile_id) [unique]
    (recipient_profile_id, status, requested_at)
    (requester_profile_id, status, requested_at)
    (status, requested_at)
  }

  Note: "Add CHECK(requester_profile_id <> recipient_profile_id); only pending can become accepted/declined/canceled."
}

Table connections {
  id bigint [pk, increment]
  profile_a_id bigint [not null, ref: > profiles.id]
  profile_b_id bigint [not null, ref: > profiles.id]
  request_id bigint [not null, unique, ref: > connection_requests.id]
  connected_at datetime [not null]

  indexes {
    (profile_a_id, profile_b_id) [unique]
    (profile_b_id)
  }

  Note: "Store ordered pair (min_id,max_id) to prevent duplicate reverse connections."
}

// Feature #2: Networking Hub

Enum conversation_type {
  direct
}

Enum moderation_status {
  clean
  flagged
  under_review
  action_taken
  dismissed
}

Enum report_reason_code {
  harassment
  spam
  hate_speech
  fraud
  other
}

Enum report_status {
  pending
  under_review
  action_taken
  dismissed
}

Table networking_connections {
  id bigint [pk, increment]
  profile_a_id bigint [not null, ref: > profiles.id]
  profile_b_id bigint [not null, ref: > profiles.id]
  request_id bigint [ref: > connection_requests.id, unique]
  is_active boolean [not null, default: true]
  connected_at datetime [not null]
  disconnected_at datetime

  indexes {
    (profile_a_id, is_active)
    (profile_b_id, is_active)
    (is_active, connected_at)
    (profile_a_id, profile_b_id) [unique]
  }

  Note: "Store ordered pair (min_id,max_id). Add CHECK(profile_a_id < profile_b_id) and CHECK(profile_a_id <> profile_b_id)."
}

Table conversations {
  id bigint [pk, increment]
  type conversation_type [not null, default: 'direct']
  connection_id bigint [unique, ref: > networking_connections.id]
  created_by_profile_id bigint [ref: > profiles.id]
  created_at datetime [not null]
  updated_at datetime [not null]

  indexes {
    (type, created_at)
  }
}

Table conversation_participants {
  id bigint [pk, increment]
  conversation_id bigint [not null, ref: > conversations.id]
  profile_id bigint [not null, ref: > profiles.id]

  indexes {
    (conversation_id, profile_id) [unique]
    (profile_id)
  }
}

Table messages {
  id bigint [pk, increment]
  conversation_id bigint [not null, ref: > conversations.id]
  sender_profile_id bigint [not null, ref: > profiles.id]
  recipient_profile_id bigint [ref: > profiles.id]
  body text [not null]
  is_flagged boolean [not null, default: false]
  flag_reason text
  moderation_status moderation_status [not null, default: 'clean']
  created_at datetime [not null]
  edited_at datetime
  deleted_at datetime

  indexes {
    (conversation_id, created_at)
    (sender_profile_id, created_at)
    (is_flagged, created_at)
    (moderation_status, created_at)
  }
}

Table profile_blocks {
  id bigint [pk, increment]
  blocker_profile_id bigint [not null, ref: > profiles.id]
  blocked_profile_id bigint [not null, ref: > profiles.id]
  reason text
  is_active boolean [not null, default: true]
  created_at datetime [not null]
  updated_at datetime [not null]

  indexes {
    (blocker_profile_id, blocked_profile_id) [unique]
    (blocker_profile_id, is_active, created_at)
    (blocked_profile_id, is_active, created_at)
  }

  Note: "Add CHECK(blocker_profile_id <> blocked_profile_id)."
}

Table moderation_assignments {
  id bigint [pk, increment]
  moderator_profile_id bigint [not null, unique, ref: > profiles.id]
  assigned_by_profile_id bigint [ref: > profiles.id]
  is_active boolean [not null, default: true]
  notes text
  assigned_at datetime [not null]
  revoked_at datetime

  indexes {
    (is_active, assigned_at)
    (moderator_profile_id, is_active)
  }
}

Table message_reports {
  id bigint [pk, increment]
  message_id bigint [not null, ref: > messages.id]
  reporter_profile_id bigint [not null, ref: > profiles.id]
  reported_profile_id bigint [not null, ref: > profiles.id]
  reason_code report_reason_code [not null, default: 'other']
  details text
  status report_status [not null, default: 'pending']
  assigned_moderator_profile_id bigint [ref: > profiles.id]
  reviewed_at datetime
  resolved_at datetime
  resolution_notes text
  created_at datetime [not null]
  updated_at datetime [not null]

  indexes {
    (message_id, reporter_profile_id) [unique]
    (status, created_at)
    (assigned_moderator_profile_id, status, created_at)
    (message_id, created_at)
    (reporter_profile_id, created_at)
  }

  Note: "Add CHECK(reporter_profile_id <> reported_profile_id)."
}
