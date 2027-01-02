export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_bans: {
        Row: {
          created_at: string
          payment_id: string | null
          reason: string
          tokens_revoked: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payment_id?: string | null
          reason: string
          tokens_revoked?: number
          user_id: string
        }
        Update: {
          created_at?: string
          payment_id?: string | null
          reason?: string
          tokens_revoked?: number
          user_id?: string
        }
        Relationships: []
      }
      account_preferences: {
        Row: {
          account_type: string | null
          adaptive_preferences: string[]
          content_categories: string[] | null
          created_at: string
          customer_preference: string | null
          email: string
          pilot_age_range: string | null
          pilot_bio: string | null
          pilot_facts: NonNullable<Json>
          pilot_interests: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string | null
          adaptive_preferences?: string[]
          content_categories?: string[] | null
          created_at?: string
          customer_preference?: string | null
          email: string
          pilot_age_range?: string | null
          pilot_bio?: string | null
          pilot_facts?: NonNullable<Json>
          pilot_interests?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: string | null
          adaptive_preferences?: string[]
          content_categories?: string[] | null
          created_at?: string
          customer_preference?: string | null
          email?: string
          pilot_age_range?: string | null
          pilot_bio?: string | null
          pilot_facts?: NonNullable<Json>
          pilot_interests?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action_detail: string | null
          action_type: string
          activity_date: string
          created_at: string
          id: string
          metadata: Json | null
          user_id: string
          user_role: string
        }
        ComputedFields: never
        Insert: {
          action_detail?: string | null
          action_type: string
          activity_date?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          user_id: string
          user_role?: string
        }
        Update: {
          action_detail?: string | null
          action_type?: string
          activity_date?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          user_id?: string
          user_role?: string
        }
        Relationships: []
      }
      age_consent_receipts: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          method: string
          policy_version: string
          revoked_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          method: string
          policy_version?: string
          revoked_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          method?: string
          policy_version?: string
          revoked_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      backup_verification_checks: {
        Row: {
          checked_by: string
          created_at: string
          export_downloaded: boolean
          id: string
          newest_backup_at: string
          notes: string | null
          storage_downloaded: boolean
        }
        ComputedFields: never
        Insert: {
          checked_by?: string
          created_at?: string
          export_downloaded?: boolean
          id?: string
          newest_backup_at: string
          notes?: string | null
          storage_downloaded?: boolean
        }
        Update: {
          checked_by?: string
          created_at?: string
          export_downloaded?: boolean
          id?: string
          newest_backup_at?: string
          notes?: string | null
          storage_downloaded?: boolean
        }
        Relationships: []
      }
      bunny_video_deliveries: {
        Row: {
          bucket: string
          created_at: string
          creator_id: string
          id: string
          source_updated_at: string
          state: string
          storage_path: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          creator_id: string
          id?: string
          source_updated_at: string
          state?: string
          storage_path: string
          video_id: string
        }
        Update: {
          bucket?: string
          created_at?: string
          creator_id?: string
          id?: string
          source_updated_at?: string
          state?: string
          storage_path?: string
          video_id?: string
        }
        Relationships: []
      }
      content_emoji_reactions: {
        Row: {
          customer_id: string
          emoji: string
          media_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          customer_id: string
          emoji: string
          media_id: string
          updated_at?: string
        }
        Update: {
          customer_id?: string
          emoji?: string
          media_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_emoji_reactions_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "creator_media"
            referencedColumns: ["id"]
          },
        ]
      }
      content_manifests: {
        Row: {
          age_at_recording_confirmed: boolean
          bucket: string
          complete_declaration: boolean
          created_at: string
          creator_id: string
          id: string
          identity_confirmed: boolean
          includes_uploader: boolean
          object_updated_at: string
          participant_ids: string[]
          participants_confirmed: boolean
          production_evidence_path: string | null
          recorded_on: string
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          rights_confirmed: boolean
          rights_evidence_path: string | null
          status: string
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          age_at_recording_confirmed?: boolean
          bucket: string
          complete_declaration?: boolean
          created_at?: string
          creator_id: string
          id?: string
          identity_confirmed?: boolean
          includes_uploader?: boolean
          object_updated_at: string
          participant_ids: string[]
          participants_confirmed?: boolean
          production_evidence_path?: string | null
          recorded_on: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          rights_confirmed?: boolean
          rights_evidence_path?: string | null
          status?: string
          storage_path: string
          title: string
        }
        Update: {
          age_at_recording_confirmed?: boolean
          bucket?: string
          complete_declaration?: boolean
          created_at?: string
          creator_id?: string
          id?: string
          identity_confirmed?: boolean
          includes_uploader?: boolean
          object_updated_at?: string
          participant_ids?: string[]
          participants_confirmed?: boolean
          production_evidence_path?: string | null
          recorded_on?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          rights_confirmed?: boolean
          rights_evidence_path?: string | null
          status?: string
          storage_path?: string
          title?: string
        }
        Relationships: []
      }
      content_participants: {
        Row: {
          aliases: string | null
          country: string | null
          created_at: string
          creator_id: string
          date_of_birth: string | null
          id: string
          id_path: string | null
          identity_confirmed: boolean
          label: string
          legal_name: string | null
          linked_user_id: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          selfie_path: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string | null
          country?: string | null
          created_at?: string
          creator_id: string
          date_of_birth?: string | null
          id?: string
          id_path?: string | null
          identity_confirmed?: boolean
          label: string
          legal_name?: string | null
          linked_user_id?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path?: string | null
          status?: string
        }
        Update: {
          aliases?: string | null
          country?: string | null
          created_at?: string
          creator_id?: string
          date_of_birth?: string | null
          id?: string
          id_path?: string | null
          identity_confirmed?: boolean
          label?: string
          legal_name?: string | null
          linked_user_id?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path?: string | null
          status?: string
        }
        Relationships: []
      }
      content_performer_index: {
        Row: {
          bucket: string
          content_record_id: string | null
          creator_id: string
          date_of_birth: string
          id: string
          indexed_at: string
          legal_name: string
          linked_user_id: string | null
          manifest_id: string
          object_updated_at: string
          participant_id: string | null
          performer_kind: string
          performer_record_id: string | null
          recorded_on: string
          reviewer_id: string
          stage_aliases: string[]
          storage_path: string
          verification_id: string | null
        }
        ComputedFields: never
        Insert: {
          bucket: string
          content_record_id?: never
          creator_id: string
          date_of_birth: string
          id?: string
          indexed_at?: string
          legal_name: string
          linked_user_id?: string | null
          manifest_id: string
          object_updated_at: string
          participant_id?: string | null
          performer_kind: string
          performer_record_id?: never
          recorded_on: string
          reviewer_id: string
          stage_aliases?: string[]
          storage_path: string
          verification_id?: string | null
        }
        Update: {
          bucket?: string
          content_record_id?: never
          creator_id?: string
          date_of_birth?: string
          id?: string
          indexed_at?: string
          legal_name?: string
          linked_user_id?: string | null
          manifest_id?: string
          object_updated_at?: string
          participant_id?: string | null
          performer_kind?: string
          performer_record_id?: never
          recorded_on?: string
          reviewer_id?: string
          stage_aliases?: string[]
          storage_path?: string
          verification_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_performer_index_manifest_id_fkey"
            columns: ["manifest_id"]
            isOneToOne: false
            referencedRelation: "content_manifests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_performer_index_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "content_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_performer_index_verification_id_fkey"
            columns: ["verification_id"]
            isOneToOne: false
            referencedRelation: "creator_verifications"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reaction_events: {
        Row: {
          customer_id: string
          id: string
          media_id: string
          new_emoji: string | null
          previous_emoji: string | null
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          customer_id: string
          id?: string
          media_id: string
          new_emoji?: string | null
          previous_emoji?: string | null
          recorded_at?: string
        }
        Update: {
          customer_id?: string
          id?: string
          media_id?: string
          new_emoji?: string | null
          previous_emoji?: string | null
          recorded_at?: string
        }
        Relationships: []
      }
      content_review_events: {
        Row: {
          actor_id: string
          created_at: string
          decision: string
          id: string
          manifest_id: string | null
          participant_id: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          decision: string
          id?: string
          manifest_id?: string | null
          participant_id?: string | null
          reason?: string | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          decision?: string
          id?: string
          manifest_id?: string | null
          participant_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_review_events_manifest_id_fkey"
            columns: ["manifest_id"]
            isOneToOne: false
            referencedRelation: "content_manifests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_review_events_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "content_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_access_escrow: {
        Row: {
          created_at: string
          creator_id: string
          creator_usd: number
          customer_id: string
          ends_at: string
          forfeited_usd: number
          id: string
          released_usd: number
          settled_at: string | null
          starts_at: string
          subscription_id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          creator_usd: number
          customer_id: string
          ends_at: string
          forfeited_usd?: number
          id?: string
          released_usd?: number
          settled_at?: string | null
          starts_at: string
          subscription_id: string
          transaction_id: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          creator_usd?: number
          customer_id?: string
          ends_at?: string
          forfeited_usd?: number
          id?: string
          released_usd?: number
          settled_at?: string | null
          starts_at?: string
          subscription_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_access_escrow_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_access_escrow_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_calendar_items: {
        Row: {
          completed_at: string | null
          created_at: string
          creator_id: string
          id: string
          kind: string
          notes: string
          remind_at: string | null
          scheduled_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          id?: string
          kind?: string
          notes?: string
          remind_at?: string | null
          scheduled_at: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          id?: string
          kind?: string
          notes?: string
          remind_at?: string | null
          scheduled_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      creator_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          creator_id: string
          id: string
          media_id: string | null
          parent_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          creator_id: string
          id?: string
          media_id?: string | null
          parent_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          creator_id?: string
          id?: string
          media_id?: string | null
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creator_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "creator_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_compliance_archive: {
        Row: {
          archived_at: string
          creator_id: string
          id: string
          snapshot: NonNullable<Json>
          withdrawal_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          creator_id: string
          id?: string
          snapshot: NonNullable<Json>
          withdrawal_id: string
        }
        Update: {
          archived_at?: string
          creator_id?: string
          id?: string
          snapshot?: NonNullable<Json>
          withdrawal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_compliance_archive_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "creator_consent_withdrawals"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_consent_withdrawals: {
        Row: {
          account_deletion_status: string
          completed_at: string | null
          creator_id: string
          id: string
          kind: string
          media_count: number
          provider_failed: number
          provider_removed: number
          reason: string | null
          requested_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          account_deletion_status?: string
          completed_at?: string | null
          creator_id: string
          id?: string
          kind: string
          media_count?: number
          provider_failed?: number
          provider_removed?: number
          reason?: string | null
          requested_at?: string
          status?: string
        }
        Update: {
          account_deletion_status?: string
          completed_at?: string | null
          creator_id?: string
          id?: string
          kind?: string
          media_count?: number
          provider_failed?: number
          provider_removed?: number
          reason?: string | null
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      creator_debut_badges: {
        Row: {
          first_platform: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_platform?: boolean
          user_id: string
        }
        Update: {
          first_platform?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_debut_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creator_debut_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      creator_drafts: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          is_published: boolean
          kind: string
          status: string
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          is_published?: boolean
          kind?: string
          status?: string
          storage_path: string
          title?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          is_published?: boolean
          kind?: string
          status?: string
          storage_path?: string
          title?: string
        }
        Relationships: []
      }
      creator_founder_pokes: {
        Row: {
          creator_id: string
          poke_day: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          poke_day: string
          received_at?: string
        }
        Update: {
          creator_id?: string
          poke_day?: string
          received_at?: string
        }
        Relationships: []
      }
      creator_heart_totals: {
        Row: {
          creator_id: string
          hearts: number
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          hearts?: number
        }
        Update: {
          creator_id?: string
          hearts?: number
        }
        Relationships: []
      }
      creator_hearts: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      creator_identity_events: {
        Row: {
          actor_id: string
          created_at: string
          event: string
          id: string
          notes: string | null
          verification_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          event: string
          id?: string
          notes?: string | null
          verification_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          event?: string
          id?: string
          notes?: string | null
          verification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_identity_events_verification_id_fkey"
            columns: ["verification_id"]
            isOneToOne: false
            referencedRelation: "creator_verifications"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_lifetime_awards: {
        Row: {
          award_year: number
          confirmed_at: string
          confirmed_by: string
          country: string
          creator_id: string
          followers: number
        }
        ComputedFields: never
        Insert: {
          award_year: number
          confirmed_at?: string
          confirmed_by: string
          country: string
          creator_id: string
          followers: number
        }
        Update: {
          award_year?: number
          confirmed_at?: string
          confirmed_by?: string
          country?: string
          creator_id?: string
          followers?: number
        }
        Relationships: [
          {
            foreignKeyName: "creator_lifetime_awards_award_year_country_creator_id_fkey"
            columns: ["award_year", "country", "creator_id"]
            isOneToOne: false
            referencedRelation: "year_end_award_candidates"
            referencedColumns: ["award_year", "country", "creator_id"]
          },
        ]
      }
      creator_media: {
        Row: {
          active_from: string | null
          active_until: string | null
          allow_permanent_buyout: boolean
          bucket: string
          created_at: string
          creator_id: string
          id: string
          library_slot: string
          media_type: string
          storage_path: string
          teaser_frame: string
          title: string
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          active_from?: string | null
          active_until?: string | null
          allow_permanent_buyout?: boolean
          bucket: string
          created_at?: string
          creator_id: string
          id?: string
          library_slot?: string
          media_type?: string
          storage_path: string
          teaser_frame?: string
          title?: string
          updated_at?: string
          views?: number
        }
        Update: {
          active_from?: string | null
          active_until?: string | null
          allow_permanent_buyout?: boolean
          bucket?: string
          created_at?: string
          creator_id?: string
          id?: string
          library_slot?: string
          media_type?: string
          storage_path?: string
          teaser_frame?: string
          title?: string
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      creator_media_retention: {
        Row: {
          bucket: string
          creator_id: string
          id: string
          media_id: string
          media_type: string
          removed_at: string
          storage_path: string
          title: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          creator_id: string
          id?: string
          media_id: string
          media_type: string
          removed_at?: string
          storage_path: string
          title: string
          uploaded_at: string
        }
        Update: {
          bucket?: string
          creator_id?: string
          id?: string
          media_id?: string
          media_type?: string
          removed_at?: string
          storage_path?: string
          title?: string
          uploaded_at?: string
        }
        Relationships: []
      }
      creator_paid_follower_totals: {
        Row: {
          creator_id: string
          followers: number
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          followers?: number
        }
        Update: {
          creator_id?: string
          followers?: number
        }
        Relationships: []
      }
      creator_paid_followers: {
        Row: {
          creator_id: string
          customer_id: string
          first_paid_at: string
          first_transaction_id: string
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          customer_id: string
          first_paid_at?: string
          first_transaction_id: string
        }
        Update: {
          creator_id?: string
          customer_id?: string
          first_paid_at?: string
          first_transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_paid_followers_first_transaction_id_fkey"
            columns: ["first_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_payout_methods: {
        Row: {
          account_holder: string | null
          account_number: string | null
          account_type: string | null
          bank_name: string | null
          ltc_address: string | null
          method: string
          routing_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_holder?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_name?: string | null
          ltc_address?: string | null
          method: string
          routing_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_holder?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_name?: string | null
          ltc_address?: string | null
          method?: string
          routing_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      creator_payouts: {
        Row: {
          amount_usd: number
          balance_before: number
          batch_id: string | null
          completed_at: string | null
          created_at: string
          creator_id: string
          id: string
          ltc_address: string | null
          notes: string | null
          status: string
          tx_hash: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          balance_before?: number
          batch_id?: string | null
          completed_at?: string | null
          created_at?: string
          creator_id: string
          id?: string
          ltc_address?: string | null
          notes?: string | null
          status?: string
          tx_hash?: string | null
        }
        Update: {
          amount_usd?: number
          balance_before?: number
          batch_id?: string | null
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          id?: string
          ltc_address?: string | null
          notes?: string | null
          status?: string
          tx_hash?: string | null
        }
        Relationships: []
      }
      creator_profile_photos: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          is_active: boolean
          nudity_set_by_admin: boolean
          shows_nudity: boolean
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          is_active?: boolean
          nudity_set_by_admin?: boolean
          shows_nudity?: boolean
          storage_path: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          is_active?: boolean
          nudity_set_by_admin?: boolean
          shows_nudity?: boolean
          storage_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      creator_reaction_settings: {
        Row: {
          creator_id: string
          enabled: boolean
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          enabled?: boolean
        }
        Update: {
          creator_id?: string
          enabled?: boolean
        }
        Relationships: []
      }
      creator_request_menus: {
        Row: {
          creator_id: string
          enabled: boolean
          items: NonNullable<Json>
          open_requests: boolean
          open_turnaround_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          enabled?: boolean
          items?: NonNullable<Json>
          open_requests?: boolean
          open_turnaround_days?: number
          updated_at?: string
        }
        Update: {
          creator_id?: string
          enabled?: boolean
          items?: NonNullable<Json>
          open_requests?: boolean
          open_turnaround_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      creator_split_settings: {
        Row: {
          creator_id: string
          creator_split_tier: Database["public"]["Enums"]["creator_split_tier"]
          custom_request_split: number
          custom_vault_split: number
          power_week_active: boolean
          power_week_expires_at: string | null
          priority_placement_until: string | null
          updated_at: string
          vip_badge: boolean
          vip_pass_purchased: Database["public"]["Enums"]["vip_pass_type"]
          vip_pass_purchased_at: string | null
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          creator_split_tier?: Database["public"]["Enums"]["creator_split_tier"]
          custom_request_split?: number
          custom_vault_split?: number
          power_week_active?: boolean
          power_week_expires_at?: string | null
          priority_placement_until?: string | null
          updated_at?: string
          vip_badge?: boolean
          vip_pass_purchased?: Database["public"]["Enums"]["vip_pass_type"]
          vip_pass_purchased_at?: string | null
        }
        Update: {
          creator_id?: string
          creator_split_tier?: Database["public"]["Enums"]["creator_split_tier"]
          custom_request_split?: number
          custom_vault_split?: number
          power_week_active?: boolean
          power_week_expires_at?: string | null
          priority_placement_until?: string | null
          updated_at?: string
          vip_badge?: boolean
          vip_pass_purchased?: Database["public"]["Enums"]["vip_pass_type"]
          vip_pass_purchased_at?: string | null
        }
        Relationships: []
      }
      creator_verifications: {
        Row: {
          country: string | null
          created_at: string
          creator_username: string | null
          date_of_birth: string
          document_bucket: string
          document_expires_on: string | null
          document_number: string | null
          document_type: string | null
          id: string
          id_back_path: string
          id_front_path: string
          identity_confirmed: boolean
          issuing_country: string | null
          legal_first_name: string
          legal_last_name: string
          residence_country: string | null
          residence_id_confirmed: boolean
          residence_reviewed_at: string | null
          residence_reviewed_by: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          selfie_path: string
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          creator_username?: string | null
          date_of_birth: string
          document_bucket?: string
          document_expires_on?: string | null
          document_number?: string | null
          document_type?: string | null
          id?: string
          id_back_path: string
          id_front_path: string
          identity_confirmed?: boolean
          issuing_country?: string | null
          legal_first_name: string
          legal_last_name: string
          residence_country?: string | null
          residence_id_confirmed?: boolean
          residence_reviewed_at?: string | null
          residence_reviewed_by?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          country?: string | null
          created_at?: string
          creator_username?: string | null
          date_of_birth?: string
          document_bucket?: string
          document_expires_on?: string | null
          document_number?: string | null
          document_type?: string | null
          id?: string
          id_back_path?: string
          id_front_path?: string
          identity_confirmed?: boolean
          issuing_country?: string | null
          legal_first_name?: string
          legal_last_name?: string
          residence_country?: string | null
          residence_id_confirmed?: boolean
          residence_reviewed_at?: string | null
          residence_reviewed_by?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      creator_vip_interest: {
        Row: {
          created_at: string
          creator_id: string
          id: number
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: never
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: never
          pass_type?: Database["public"]["Enums"]["vip_pass_type"]
        }
        Relationships: []
      }
      creator_wallets: {
        Row: {
          created_at: string
          id: string
          ltc_address: string | null
          pending_balance: number
          total_earned: number
          total_paid: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ltc_address?: string | null
          pending_balance?: number
          total_earned?: number
          total_paid?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ltc_address?: string | null
          pending_balance?: number
          total_earned?: number
          total_paid?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      creator_withdrawal_settlements: {
        Row: {
          clawback_usd: number
          created_at: string
          creator_id: string
          deducted_usd: number
          escrow_earned_released_usd: number
          escrow_forfeited_usd: number
          final_net_usd: number
          id: string
          pending_before: number
          platform_covered_usd: number
          withdrawal_id: string
        }
        ComputedFields: never
        Insert: {
          clawback_usd: number
          created_at?: string
          creator_id: string
          deducted_usd: number
          escrow_earned_released_usd?: number
          escrow_forfeited_usd?: number
          final_net_usd: number
          id?: string
          pending_before: number
          platform_covered_usd: number
          withdrawal_id: string
        }
        Update: {
          clawback_usd?: number
          created_at?: string
          creator_id?: string
          deducted_usd?: number
          escrow_earned_released_usd?: number
          escrow_forfeited_usd?: number
          final_net_usd?: number
          id?: string
          pending_before?: number
          platform_covered_usd?: number
          withdrawal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_withdrawal_settlements_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "creator_consent_withdrawals"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_request_payment_receipts: {
        Row: {
          amount_usd: number
          base_usd: number
          created_at: string
          currency: string
          order_id: string
          payment_id: string
          request_id: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          base_usd: number
          created_at?: string
          currency?: string
          order_id: string
          payment_id: string
          request_id: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_usd?: number
          base_usd?: number
          created_at?: string
          currency?: string
          order_id?: string
          payment_id?: string
          request_id?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      custom_requests: {
        Row: {
          amount_usd: number
          calendar_agreed_at: string | null
          counter_message: string | null
          counter_offer_usd: number | null
          created_at: string
          creator_archived_at: string | null
          creator_id: string | null
          creator_name: string | null
          creator_share_usd: number
          customer_id: string
          delivery_access_until: string | null
          delivery_path: string | null
          delivery_uploaded_at: string | null
          description: string
          expires_at: string | null
          fulfilled_at: string | null
          fulfillment_deadline: string | null
          id: string
          menu_snapshot: Json | null
          origin_country: string | null
          payment_id: string | null
          platform_share_usd: number
          pricing_mode: string
          request_nonce: string | null
          status: string
          tokens: number
          turnaround_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_usd?: number
          calendar_agreed_at?: string | null
          counter_message?: string | null
          counter_offer_usd?: number | null
          created_at?: string
          creator_archived_at?: string | null
          creator_id?: string | null
          creator_name?: string | null
          creator_share_usd?: number
          customer_id: string
          delivery_access_until?: string | null
          delivery_path?: string | null
          delivery_uploaded_at?: string | null
          description?: string
          expires_at?: string | null
          fulfilled_at?: string | null
          fulfillment_deadline?: string | null
          id?: string
          menu_snapshot?: Json | null
          origin_country?: string | null
          payment_id?: string | null
          platform_share_usd?: number
          pricing_mode?: string
          request_nonce?: string | null
          status?: string
          tokens?: number
          turnaround_days?: number
          updated_at?: string
        }
        Update: {
          amount_usd?: number
          calendar_agreed_at?: string | null
          counter_message?: string | null
          counter_offer_usd?: number | null
          created_at?: string
          creator_archived_at?: string | null
          creator_id?: string | null
          creator_name?: string | null
          creator_share_usd?: number
          customer_id?: string
          delivery_access_until?: string | null
          delivery_path?: string | null
          delivery_uploaded_at?: string | null
          description?: string
          expires_at?: string | null
          fulfilled_at?: string | null
          fulfillment_deadline?: string | null
          id?: string
          menu_snapshot?: Json | null
          origin_country?: string | null
          payment_id?: string | null
          platform_share_usd?: number
          pricing_mode?: string
          request_nonce?: string | null
          status?: string
          tokens?: number
          turnaround_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_adult_approvals: {
        Row: {
          approved_at: string
          approved_until: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_until: string
          user_id: string
        }
        Update: {
          approved_at?: string
          approved_until?: string
          user_id?: string
        }
        Relationships: []
      }
      customer_age_audits: {
        Row: {
          encrypted_decision: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          encrypted_decision: string
          user_id: string
        }
        Update: {
          encrypted_decision?: string
          user_id?: string
        }
        Relationships: []
      }
      customer_launch_waitlist: {
        Row: {
          country: string
          joined_at: string
          language: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country: string
          joined_at?: string
          language?: string
          user_id: string
        }
        Update: {
          country?: string
          joined_at?: string
          language?: string
          user_id?: string
        }
        Relationships: []
      }
      customer_waitlist_campaign: {
        Row: {
          id: boolean
          started_at: string
          started_by: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          started_at?: string
          started_by: string
        }
        Update: {
          id?: boolean
          started_at?: string
          started_by?: string
        }
        Relationships: []
      }
      customer_waitlist_delivery: {
        Row: {
          attempted_at: string | null
          sent_at: string | null
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          sent_at?: string | null
          state?: string
          user_id: string
        }
        Update: {
          attempted_at?: string | null
          sent_at?: string | null
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      data_retention_policies: {
        Row: {
          basis: string
          category: string
          retention: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          basis: string
          category: string
          retention: string
          updated_at?: string
        }
        Update: {
          basis?: string
          category?: string
          retention?: string
          updated_at?: string
        }
        Relationships: []
      }
      disposable_email_domains: {
        Row: {
          added_at: string
          domain: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          domain: string
        }
        Update: {
          added_at?: string
          domain?: string
        }
        Relationships: []
      }
      dmca_requests: {
        Row: {
          accuracy_statement: boolean
          admin_notes: string | null
          complainant_address: string | null
          complainant_email: string
          complainant_name: string
          complainant_phone: string | null
          copyright_owner: string
          created_at: string
          good_faith_statement: boolean
          id: string
          infringing_urls: string
          ip_address: string | null
          original_work_description: string
          reviewed_at: string | null
          reviewer_id: string | null
          signature: string
          status: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          accuracy_statement?: boolean
          admin_notes?: string | null
          complainant_address?: string | null
          complainant_email: string
          complainant_name: string
          complainant_phone?: string | null
          copyright_owner: string
          created_at?: string
          good_faith_statement?: boolean
          id?: string
          infringing_urls: string
          ip_address?: string | null
          original_work_description: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          signature: string
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          accuracy_statement?: boolean
          admin_notes?: string | null
          complainant_address?: string | null
          complainant_email?: string
          complainant_name?: string
          complainant_phone?: string | null
          copyright_owner?: string
          created_at?: string
          good_faith_statement?: boolean
          id?: string
          infringing_urls?: string
          ip_address?: string | null
          original_work_description?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          signature?: string
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      dtt_identity_reviews: {
        Row: {
          audience: string
          capture_consent_version: string
          capture_consented_at: string
          country: string | null
          creator_username: string | null
          creator_verification_id: string | null
          date_of_birth: string
          document_bucket: string
          document_expires_on: string
          document_number: string
          document_type: string
          face_confirmed: boolean
          face_video_path: string
          id: string
          id_back_path: string
          id_front_path: string
          identity_confirmed: boolean
          issuing_country: string
          legal_first_name: string
          legal_last_name: string
          real_person_confirmed_at: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_notes: string | null
          selfie_path: string
          status: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          capture_consent_version?: string
          capture_consented_at?: string
          country?: string | null
          creator_username?: string | null
          creator_verification_id?: string | null
          date_of_birth: string
          document_bucket: string
          document_expires_on: string
          document_number: string
          document_type: string
          face_confirmed?: boolean
          face_video_path: string
          id?: string
          id_back_path: string
          id_front_path: string
          identity_confirmed?: boolean
          issuing_country: string
          legal_first_name: string
          legal_last_name?: string
          real_person_confirmed_at?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path: string
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          audience?: string
          capture_consent_version?: string
          capture_consented_at?: string
          country?: string | null
          creator_username?: string | null
          creator_verification_id?: string | null
          date_of_birth?: string
          document_bucket?: string
          document_expires_on?: string
          document_number?: string
          document_type?: string
          face_confirmed?: boolean
          face_video_path?: string
          id?: string
          id_back_path?: string
          id_front_path?: string
          identity_confirmed?: boolean
          issuing_country?: string
          legal_first_name?: string
          legal_last_name?: string
          real_person_confirmed_at?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_notes?: string | null
          selfie_path?: string
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      entry_pass_payment_receipts: {
        Row: {
          amount_usd: number
          created_at: string
          currency: string
          method: string
          order_id: string
          payment_id: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          currency?: string
          method: string
          order_id: string
          payment_id: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_usd?: number
          created_at?: string
          currency?: string
          method?: string
          order_id?: string
          payment_id?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      entry_passes: {
        Row: {
          amount_usd: number
          created_at: string
          expires_at: string
          granted_at: string
          id: string
          method: string
          payment_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          expires_at: string
          granted_at?: string
          id?: string
          method?: string
          payment_id: string
          status?: string
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          expires_at?: string
          granted_at?: string
          id?: string
          method?: string
          payment_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      fan_messages: {
        Row: {
          body: string
          created_at: string
          creator_id: string
          fan_id: string | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          creator_id: string
          fan_id?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          creator_id?: string
          fan_id?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: []
      }
      feed_post_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          caption: string
          country_code: string
          created_at: string
          creator_category: string
          creator_id: string
          id: string
          media_id: string | null
          vault_preview: boolean
        }
        ComputedFields: never
        Insert: {
          caption?: string
          country_code: string
          created_at?: string
          creator_category: string
          creator_id: string
          id?: string
          media_id?: string | null
          vault_preview?: boolean
        }
        Update: {
          caption?: string
          country_code?: string
          created_at?: string
          creator_category?: string
          creator_id?: string
          id?: string
          media_id?: string | null
          vault_preview?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "creator_media"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_creators: {
        Row: {
          country: string
          creator_id: string
          ends_at: string
          locked_at: string
          slot: number
          split_creator: number
          split_platform: number
          vault_side: string
        }
        ComputedFields: never
        Insert: {
          country: string
          creator_id: string
          ends_at?: string
          locked_at?: string
          slot: number
          split_creator?: number
          split_platform?: number
          vault_side: string
        }
        Update: {
          country?: string
          creator_id?: string
          ends_at?: string
          locked_at?: string
          slot?: number
          split_creator?: number
          split_platform?: number
          vault_side?: string
        }
        Relationships: []
      }
      galaxy_flight_log: {
        Row: {
          country: string
          flown_seconds: number
          id: number
          kills: number
          recorded_at: string
          user_id: string
          won: boolean
        }
        ComputedFields: never
        Insert: {
          country: string
          flown_seconds: number
          id?: never
          kills: number
          recorded_at?: string
          user_id: string
          won: boolean
        }
        Update: {
          country?: string
          flown_seconds?: number
          id?: never
          kills?: number
          recorded_at?: string
          user_id?: string
          won?: boolean
        }
        Relationships: []
      }
      galaxy_flight_starts: {
        Row: {
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          started_at?: string
          user_id: string
        }
        Update: {
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      galaxy_pilot_records: {
        Row: {
          best: number
          country: string
          created_at: string
          deaths: number
          flights: number
          kills: number
          pilot_role: string | null
          updated_at: string
          user_id: string
          wins: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          best?: number
          country: string
          created_at?: string
          deaths?: number
          flights?: number
          kills?: number
          pilot_role?: string | null
          updated_at?: string
          user_id: string
          wins?: number
          xp?: number
        }
        Update: {
          best?: number
          country?: string
          created_at?: string
          deaths?: number
          flights?: number
          kills?: number
          pilot_role?: string | null
          updated_at?: string
          user_id?: string
          wins?: number
          xp?: number
        }
        Relationships: []
      }
      legal_consents: {
        Row: {
          consent_text: string
          consent_type: string
          created_at: string
          email: string | null
          id: string
          ip_address: string | null
          terms_version: string
          user_agent: string | null
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          consent_type?: string
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          terms_version?: string
          user_agent?: string | null
          user_id?: string | null
          username?: string | null
        }
        Update: {
          consent_text?: string
          consent_type?: string
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          terms_version?: string
          user_agent?: string | null
          user_id?: string | null
          username?: string | null
        }
        Relationships: []
      }
      market_demand: {
        Row: {
          created_at: string
          id: string
          keyword: string
          search_count: number
          user_email: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          keyword: string
          search_count?: number
          user_email?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          keyword?: string
          search_count?: number
          user_email?: string | null
        }
        Relationships: []
      }
      media_view_receipts: {
        Row: {
          media_id: string
          viewed_on: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          media_id: string
          viewed_on?: string
          viewer_id: string
        }
        Update: {
          media_id?: string
          viewed_on?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_view_receipts_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "creator_media"
            referencedColumns: ["id"]
          },
        ]
      }
      participant_consents: {
        Row: {
          consent_text: string
          consented_at: string
          id: string
          manifest_id: string
          participant_id: string
          release_path: string
          revoked_at: string | null
          signed_name: string
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          consented_at?: string
          id?: string
          manifest_id: string
          participant_id: string
          release_path: string
          revoked_at?: string | null
          signed_name: string
        }
        Update: {
          consent_text?: string
          consented_at?: string
          id?: string
          manifest_id?: string
          participant_id?: string
          release_path?: string
          revoked_at?: string | null
          signed_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "participant_consents_manifest_id_fkey"
            columns: ["manifest_id"]
            isOneToOne: false
            referencedRelation: "content_manifests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participant_consents_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "content_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      participant_invitations: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          manifest_id: string | null
          participant_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          manifest_id?: string | null
          participant_id: string
          token_hash: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          manifest_id?: string | null
          participant_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "participant_invitations_manifest_id_fkey"
            columns: ["manifest_id"]
            isOneToOne: false
            referencedRelation: "content_manifests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participant_invitations_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "content_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_batches: {
        Row: {
          admin_user_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          nowpayments_batch_id: string | null
          payout_details: Json | null
          status: string
          total_amount: number
          total_creators: number
        }
        ComputedFields: never
        Insert: {
          admin_user_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          nowpayments_batch_id?: string | null
          payout_details?: Json | null
          status?: string
          total_amount?: number
          total_creators?: number
        }
        Update: {
          admin_user_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          nowpayments_batch_id?: string | null
          payout_details?: Json | null
          status?: string
          total_amount?: number
          total_creators?: number
        }
        Relationships: []
      }
      pending_ltc_payments: {
        Row: {
          amount_usd: number
          created_at: string
          expires_at: string
          id: string
          ltc_address: string
          ltc_amount: number
          status: string
          tokens: number
          tx_hash: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          expires_at?: string
          id?: string
          ltc_address: string
          ltc_amount: number
          status?: string
          tokens: number
          tx_hash?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          expires_at?: string
          id?: string
          ltc_address?: string
          ltc_amount?: number
          status?: string
          tokens?: number
          tx_hash?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      persona_inquiries: {
        Row: {
          checked_at: string
          created_at: string
          dtt_decision: string | null
          dtt_notes: string | null
          dtt_reviewed_at: string | null
          dtt_reviewer_id: string | null
          environment: string
          inquiry_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          created_at?: string
          dtt_decision?: string | null
          dtt_notes?: string | null
          dtt_reviewed_at?: string | null
          dtt_reviewer_id?: string | null
          environment?: string
          inquiry_id: string
          status?: string
          user_id: string
        }
        Update: {
          checked_at?: string
          created_at?: string
          dtt_decision?: string | null
          dtt_notes?: string | null
          dtt_reviewed_at?: string | null
          dtt_reviewer_id?: string | null
          environment?: string
          inquiry_id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_suggestions: {
        Row: {
          anonymous: boolean
          created_at: string
          english_text: string | null
          id: string
          original_text: string
          role: string | null
          source_lang: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          created_at?: string
          english_text?: string | null
          id?: string
          original_text: string
          role?: string | null
          source_lang?: string | null
          user_id?: string | null
        }
        Update: {
          anonymous?: boolean
          created_at?: string
          english_text?: string | null
          id?: string
          original_text?: string
          role?: string | null
          source_lang?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      power_weeks: {
        Row: {
          active: boolean
          created_at: string
          creator_id: string
          ends_at: string
          id: string
          milestone_followers: number
          paid_amount_usd: number | null
          paid_at: string | null
          paid_note: string | null
          split_creator: number
          split_platform: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          creator_id: string
          ends_at: string
          id?: string
          milestone_followers: number
          paid_amount_usd?: number | null
          paid_at?: string | null
          paid_note?: string | null
          split_creator?: number
          split_platform?: number
          started_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          creator_id?: string
          ends_at?: string
          id?: string
          milestone_followers?: number
          paid_amount_usd?: number | null
          paid_at?: string | null
          paid_note?: string | null
          split_creator?: number
          split_platform?: number
          started_at?: string
        }
        Relationships: []
      }
      profile_backdrop_settings: {
        Row: {
          design_id: string | null
          updated_at: string
          upload_path: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          design_id?: string | null
          updated_at?: string
          upload_path?: string | null
          user_id: string
        }
        Update: {
          design_id?: string | null
          updated_at?: string
          upload_path?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          adaptive_tags: string[]
          avatar_config: NonNullable<Json>
          avatar_url: string | null
          content_labels: string[] | null
          country: string | null
          created_at: string
          date_of_birth: string | null
          display_name: string | null
          email: string | null
          id: string
          is_verified: boolean
          legal_first_name: string | null
          legal_last_name: string | null
          preferred_language: string | null
          role: string
          role_chosen: boolean
          tags: string[]
          ui_theme: NonNullable<Json>
          updated_at: string
          user_id: string
          vault_side: string
          verification_reviewed_at: string | null
          verification_reviewer_notes: string | null
          verification_status: string
          verification_submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          adaptive_tags?: string[]
          avatar_config?: NonNullable<Json>
          avatar_url?: string | null
          content_labels?: string[] | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          is_verified?: boolean
          legal_first_name?: string | null
          legal_last_name?: string | null
          preferred_language?: string | null
          role?: string
          role_chosen?: boolean
          tags?: string[]
          ui_theme?: NonNullable<Json>
          updated_at?: string
          user_id: string
          vault_side?: string
          verification_reviewed_at?: string | null
          verification_reviewer_notes?: string | null
          verification_status?: string
          verification_submitted_at?: string | null
        }
        Update: {
          adaptive_tags?: string[]
          avatar_config?: NonNullable<Json>
          avatar_url?: string | null
          content_labels?: string[] | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          is_verified?: boolean
          legal_first_name?: string | null
          legal_last_name?: string | null
          preferred_language?: string | null
          role?: string
          role_chosen?: boolean
          tags?: string[]
          ui_theme?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          vault_side?: string
          verification_reviewed_at?: string | null
          verification_reviewer_notes?: string | null
          verification_status?: string
          verification_submitted_at?: string | null
        }
        Relationships: []
      }
      records_custodian: {
        Row: {
          compliance_email: string
          custodian_name: string
          id: boolean
          inspection_address: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compliance_email: string
          custodian_name: string
          id?: boolean
          inspection_address: string
          updated_at?: string
        }
        Update: {
          compliance_email?: string
          custodian_name?: string
          id?: boolean
          inspection_address?: string
          updated_at?: string
        }
        Relationships: []
      }
      saved_payment_methods: {
        Row: {
          brand: string | null
          created_at: string
          id: string
          last4: string | null
          processor: string
          processor_token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          id?: string
          last4?: string | null
          processor?: string
          processor_token?: string | null
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          id?: string
          last4?: string | null
          processor?: string
          processor_token?: string | null
          user_id?: string
        }
        Relationships: []
      }
      security_access_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          outcome: string
          source: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          outcome?: string
          source: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          outcome?: string
          source?: string
        }
        Relationships: []
      }
      shooting_star_creators: {
        Row: {
          created_at: string
          creator_id: string
          picked_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          picked_by: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          picked_by?: string
        }
        Relationships: []
      }
      space_meet_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      space_meet_messages: {
        Row: {
          body: string
          created_at: string
          handle: string
          id: number
          kind: string
          look: string | null
          room: string
          sender_id: string
          to_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          handle: string
          id?: never
          kind: string
          look?: string | null
          room: string
          sender_id: string
          to_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          handle?: string
          id?: never
          kind?: string
          look?: string | null
          room?: string
          sender_id?: string
          to_id?: string | null
        }
        Relationships: []
      }
      space_meet_presence: {
        Row: {
          craft: string
          handle: string
          hidden: boolean
          last_seen: string
          look: string | null
          partner: string | null
          room: string
          user_id: string
          want: string | null
          want_at: string | null
        }
        ComputedFields: never
        Insert: {
          craft: string
          handle: string
          hidden?: boolean
          last_seen?: string
          look?: string | null
          partner?: string | null
          room: string
          user_id: string
          want?: string | null
          want_at?: string | null
        }
        Update: {
          craft?: string
          handle?: string
          hidden?: boolean
          last_seen?: string
          look?: string | null
          partner?: string | null
          room?: string
          user_id?: string
          want?: string | null
          want_at?: string | null
        }
        Relationships: []
      }
      space_meet_reports: {
        Row: {
          created_at: string
          handle: string
          id: number
          messages: NonNullable<Json>
          reported_id: string
          reporter_id: string
          room: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handle: string
          id?: never
          messages?: NonNullable<Json>
          reported_id: string
          reporter_id: string
          room: string
        }
        Update: {
          created_at?: string
          handle?: string
          id?: never
          messages?: NonNullable<Json>
          reported_id?: string
          reporter_id?: string
          room?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          autorenew: boolean
          created_at: string
          creator_id: string
          creator_name: string | null
          customer_id: string
          expires_at: string
          id: string
          last_renewed_at: string | null
          renewal_count: number
          started_at: string
          status: string
          updated_at: string
          warned_24h: boolean
        }
        ComputedFields: never
        Insert: {
          autorenew?: boolean
          created_at?: string
          creator_id: string
          creator_name?: string | null
          customer_id: string
          expires_at: string
          id?: string
          last_renewed_at?: string | null
          renewal_count?: number
          started_at?: string
          status?: string
          updated_at?: string
          warned_24h?: boolean
        }
        Update: {
          autorenew?: boolean
          created_at?: string
          creator_id?: string
          creator_name?: string | null
          customer_id?: string
          expires_at?: string
          id?: string
          last_renewed_at?: string | null
          renewal_count?: number
          started_at?: string
          status?: string
          updated_at?: string
          warned_24h?: boolean
        }
        Relationships: []
      }
      token_balances: {
        Row: {
          balance: number
          bit_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          bit_cents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          bit_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      token_payment_receipts: {
        Row: {
          amount_usd: number
          created_at: string
          currency: string
          order_id: string
          payment_id: string
          tokens: number
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          currency?: string
          order_id: string
          payment_id: string
          tokens: number
          user_id: string
          verified_at?: string | null
        }
        Update: {
          amount_usd?: number
          created_at?: string
          currency?: string
          order_id?: string
          payment_id?: string
          tokens?: number
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      token_purchases: {
        Row: {
          amount_usd: number
          created_at: string
          id: string
          package_type: string | null
          payment_id: string
          platform_fee_collected: number
          status: string
          tokens_credited: number
          tokens_remaining: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          id?: string
          package_type?: string | null
          payment_id: string
          platform_fee_collected?: number
          status?: string
          tokens_credited: number
          tokens_remaining?: number
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          id?: string
          package_type?: string | null
          payment_id?: string
          platform_fee_collected?: number
          status?: string
          tokens_credited?: number
          tokens_remaining?: number
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount_usd: number
          bit_cents_spent: number
          buyer_id: string | null
          created_at: string
          creator_id: string
          creator_share_percent: number
          creator_share_usd: number
          entry_tax: number
          id: string
          payment_id: string | null
          platform_commission: number
          platform_share_usd: number
          purchase_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          bit_cents_spent?: number
          buyer_id?: string | null
          created_at?: string
          creator_id: string
          creator_share_percent?: number
          creator_share_usd: number
          entry_tax?: number
          id?: string
          payment_id?: string | null
          platform_commission?: number
          platform_share_usd: number
          purchase_id?: string | null
          status?: string
        }
        Update: {
          amount_usd?: number
          bit_cents_spent?: number
          buyer_id?: string | null
          created_at?: string
          creator_id?: string
          creator_share_percent?: number
          creator_share_usd?: number
          entry_tax?: number
          id?: string
          payment_id?: string | null
          platform_commission?: number
          platform_share_usd?: number
          purchase_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "token_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      translation_cache: {
        Row: {
          created_at: string
          lang: string
          source: string
          translated: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lang: string
          source: string
          translated: string
        }
        Update: {
          created_at?: string
          lang?: string
          source?: string
          translated?: string
        }
        Relationships: []
      }
      user_permanent_library: {
        Row: {
          creator_id: string
          customer_id: string
          id: string
          purchased_at: string
          transaction_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          customer_id: string
          id?: string
          purchased_at?: string
          transaction_id: string
          video_id: string
        }
        Update: {
          creator_id?: string
          customer_id?: string
          id?: string
          purchased_at?: string
          transaction_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permanent_library_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permanent_library_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "creator_media"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_early_access: {
        Row: {
          customer_id: string
          purchased_at: string
          transaction_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          customer_id: string
          purchased_at?: string
          transaction_id: string
          video_id: string
        }
        Update: {
          customer_id?: string
          purchased_at?: string
          transaction_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_early_access_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_early_access_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "creator_media"
            referencedColumns: ["id"]
          },
        ]
      }
      vip_pass_checkouts: {
        Row: {
          amount_usd: number
          created_at: string
          creator_id: string
          expires_at: string
          id: string
          invoice_started_at: string | null
          invoice_url: string | null
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
          payment_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          creator_id: string
          expires_at?: string
          id?: string
          invoice_started_at?: string | null
          invoice_url?: string | null
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
          payment_id?: string | null
          status?: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          creator_id?: string
          expires_at?: string
          id?: string
          invoice_started_at?: string | null
          invoice_url?: string | null
          pass_type?: Database["public"]["Enums"]["vip_pass_type"]
          payment_id?: string | null
          status?: string
        }
        Relationships: []
      }
      vip_pass_inventory: {
        Row: {
          id: boolean
          passes_sold: number
          total_passes_cap: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          passes_sold?: number
          total_passes_cap?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          passes_sold?: number
          total_passes_cap?: number
          updated_at?: string
        }
        Relationships: []
      }
      vip_pass_payment_receipts: {
        Row: {
          amount_usd: number
          applied_at: string | null
          created_at: string
          creator_id: string
          currency: string
          order_id: string | null
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
          payment_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          applied_at?: string | null
          created_at?: string
          creator_id: string
          currency?: string
          order_id?: string | null
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
          payment_id: string
          verified_at?: string | null
        }
        Update: {
          amount_usd?: number
          applied_at?: string | null
          created_at?: string
          creator_id?: string
          currency?: string
          order_id?: string | null
          pass_type?: Database["public"]["Enums"]["vip_pass_type"]
          payment_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      withdrawal_customer_credits: {
        Row: {
          bit_cents: number
          created_at: string
          creator_clawback_usd: number
          creator_id: string
          customer_id: string
          days_remaining: number
          id: string
          source: string
          source_id: string
          withdrawal_id: string
        }
        ComputedFields: never
        Insert: {
          bit_cents: number
          created_at?: string
          creator_clawback_usd: number
          creator_id: string
          customer_id: string
          days_remaining: number
          id?: string
          source: string
          source_id: string
          withdrawal_id: string
        }
        Update: {
          bit_cents?: number
          created_at?: string
          creator_clawback_usd?: number
          creator_id?: string
          customer_id?: string
          days_remaining?: number
          id?: string
          source?: string
          source_id?: string
          withdrawal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_customer_credits_withdrawal_id_fkey"
            columns: ["withdrawal_id"]
            isOneToOne: false
            referencedRelation: "creator_consent_withdrawals"
            referencedColumns: ["id"]
          },
        ]
      }
      year_end_award_candidates: {
        Row: {
          award_year: number
          country: string
          creator_id: string
          display_name: string | null
          followers: number
        }
        ComputedFields: never
        Insert: {
          award_year: number
          country: string
          creator_id: string
          display_name?: string | null
          followers: number
        }
        Update: {
          award_year?: number
          country?: string
          creator_id?: string
          display_name?: string | null
          followers?: number
        }
        Relationships: [
          {
            foreignKeyName: "year_end_award_candidates_award_year_fkey"
            columns: ["award_year"]
            isOneToOne: false
            referencedRelation: "year_end_award_reviews"
            referencedColumns: ["award_year"]
          },
        ]
      }
      year_end_award_reviews: {
        Row: {
          award_year: number
          cutoff_at: string
          excluded_country_count: number
          prepared_at: string
          prepared_by: string
        }
        ComputedFields: never
        Insert: {
          award_year: number
          cutoff_at: string
          excluded_country_count?: number
          prepared_at?: string
          prepared_by: string
        }
        Update: {
          award_year?: number
          cutoff_at?: string
          excluded_country_count?: number
          prepared_at?: string
          prepared_by?: string
        }
        Relationships: []
      }
      yoti_age_checks: {
        Row: {
          created_at: string
          environment: string
          id: string
          method: string | null
          server_verified_at: string | null
          session_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment?: string
          id?: string
          method?: string | null
          server_verified_at?: string | null
          session_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          method?: string | null
          server_verified_at?: string | null
          session_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: {
          adaptive_tags: string[] | null
          avatar_config: Json | null
          country: string | null
          created_at: string | null
          display_name: string | null
          profile_photo_path: string | null
          role: string | null
          tags: string[] | null
          user_id: string | null
          vault_side: string | null
        }
        ComputedFields: never
        Insert: {
          adaptive_tags?: never
          avatar_config?: Json | null
          country?: string | null
          created_at?: string | null
          display_name?: string | null
          profile_photo_path?: never
          role?: string | null
          tags?: string[] | null
          user_id?: string | null
          vault_side?: string | null
        }
        Update: {
          adaptive_tags?: never
          avatar_config?: Json | null
          country?: string | null
          created_at?: string | null
          display_name?: string | null
          profile_photo_path?: never
          role?: string | null
          tags?: string[] | null
          user_id?: string | null
          vault_side?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_customer_launch_waitlist: {
        Args: { _country?: string; _offset?: number }
        Returns: Json
      }
      admin_customer_waitlist_campaign_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_founder_poke_top_ten: { Args: { _end_day?: string }; Returns: Json }
      admin_galaxy_browsing_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          adaptive: number
          country: string
          gay_men: number
          lesbian_women: number
        }[]
      }
      admin_galaxy_country_play: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          flights: number
          gamers: number
          kills: number
          last_played: string
          wins: number
        }[]
      }
      admin_galaxy_gamer_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          both_picks: number
          country: string
          creators: number
          fans: number
          gamers: number
          men: number
          trans_men: number
          trans_women: number
          unpicked: number
          women: number
        }[]
      }
      admin_lift_ban: { Args: { _user_id: string }; Returns: boolean }
      admin_set_creator_photo_nudity: {
        Args: { _creator: string; _shows: boolean }
        Returns: number
      }
      admin_set_shooting_star: {
        Args: { _creator: string; _on: boolean }
        Returns: boolean
      }
      admin_shooting_stars: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          creator_id: string
          display_name: string
          has_photo: boolean
          picked: boolean
        }[]
      }
      admin_vip_launch_list: { Args: { _offset?: number }; Returns: Json }
      apply_verified_vip_pass: {
        Args: { _payment_id: string }
        Returns: boolean
      }
      archive_request_delivery: {
        Args: { _request_id: string }
        Returns: undefined
      }
      attach_request_delivery: {
        Args: { _path: string; _request_id: string }
        Returns: undefined
      }
      attach_vip_invoice: {
        Args: { _checkout: string; _payment: string; _url: string }
        Returns: undefined
      }
      begin_galaxy_flight: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      bunny_source_current: { Args: { _id: string }; Returns: boolean }
      buy_fifth_video: {
        Args: { _video_id: string }
        Returns: {
          autorenew: boolean
          created_at: string
          creator_id: string
          creator_name: string | null
          customer_id: string
          expires_at: string
          id: string
          last_renewed_at: string | null
          renewal_count: number
          started_at: string
          status: string
          updated_at: string
          warned_24h: boolean
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      buy_permanent_video: { Args: { _video_id: string }; Returns: string }
      caller_is_banned: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_react_to_content: { Args: { _media_id: string }; Returns: boolean }
      can_stage_creator_draft: { Args: { _user: string }; Returns: boolean }
      can_upload_creator_media: {
        Args: { _creator_id: string }
        Returns: boolean
      }
      can_upload_request_delivery: { Args: { _name: string }; Returns: boolean }
      can_view_feed: { Args: { _uid: string }; Returns: boolean }
      claim_founding_slot: { Args: { _creator_id: string }; Returns: undefined }
      claim_vip_invoice: { Args: { _checkout: string }; Returns: boolean }
      comment_author: { Args: { _id: string }; Returns: string }
      confirm_year_end_award: {
        Args: { _country: string; _creator: string; _year: number }
        Returns: Json
      }
      consume_purchase_token: { Args: { _user_id: string }; Returns: string }
      content_is_cleared: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      content_reaction_state: { Args: { _media_id: string }; Returns: Json }
      content_review_access: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      create_menu_request: {
        Args: {
          _creator: string
          _description: string
          _item_index: number
          _nonce: string
          _offer: number
        }
        Returns: string
      }
      creator_adult_approved: { Args: { _uid: string }; Returns: boolean }
      creator_browsing_pages: {
        Args: { _side: string; _tags: string[] }
        Returns: string[]
      }
      creator_is_star_eligible: { Args: { _creator: string }; Returns: boolean }
      creator_photo_shows_nudity: { Args: { _path: string }; Returns: boolean }
      creator_request_split_percent: {
        Args: { _creator_id: string }
        Returns: number
      }
      creator_split_percent: { Args: { _creator_id: string }; Returns: number }
      credit_entry_pass: {
        Args: {
          _amount_usd: number
          _method?: string
          _payment_id: string
          _user_id: string
        }
        Returns: boolean
      }
      credit_tokens: {
        Args: {
          _amount_usd: number
          _payment_id: string
          _tokens: number
          _user_id: string
        }
        Returns: boolean
      }
      customer_entry_price: { Args: { _user_id: string }; Returns: number }
      customer_identity_approved: { Args: { _user: string }; Returns: boolean }
      customer_waitlist_campaign_batch: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          user_id: string
        }[]
      }
      customer_waitlist_flag: { Args: { _user: string }; Returns: string }
      display_name_available: { Args: { _name: string }; Returns: boolean }
      dtt_evidence_referenced: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      dtt_identity_collection_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      dtt_review_evidence_referenced: {
        Args: { _path: string }
        Returns: boolean
      }
      email_is_disposable: { Args: { _email: string }; Returns: boolean }
      fifth_video_storage_access: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      finalize_customer_age_review: {
        Args: { _encrypted: string; _id: string }
        Returns: undefined
      }
      galaxy_country_standings: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          creators: number
          fans: number
          flights: number
          kills: number
          pilots: number
          wins: number
        }[]
      }
      galaxy_station_population: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          creators: number
          fans: number
          members: number
        }[]
      }
      get_active_teasers: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_from: string | null
          active_until: string | null
          allow_permanent_buyout: boolean
          bucket: string
          created_at: string
          creator_id: string
          id: string
          library_slot: string
          media_type: string
          storage_path: string
          teaser_frame: string
          title: string
          updated_at: string
          views: number
        }[]
        SetofOptions: {
          from: "*"
          to: "creator_media"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_creator_fifth_video: {
        Args: { _creator_id: string }
        Returns: {
          id: string
          purchased: boolean
          title: string
        }[]
      }
      get_creator_library_count: {
        Args: { _creator_id: string }
        Returns: number
      }
      get_creator_vip_status: { Args: { _creator_id: string }; Returns: Json }
      get_feed_posts: {
        Args: {
          _category: string
          _country: string
          _offset?: number
          _tab: string
        }
        Returns: {
          avatar_config: Json
          caption: string
          comments: number
          country_code: string
          created_at: string
          creator_category: string
          creator_id: string
          display_name: string
          id: string
          liked: boolean
          likes: number
          media_id: string
          media_path: string
          media_type: string
          profile_photo_path: string
          vault_preview: boolean
        }[]
      }
      get_founding_creators_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: string
          display_name: string
          slot: number
          vault_side: string
        }[]
      }
      get_heart_counts: {
        Args: { _creator_ids: string[] }
        Returns: {
          creator_id: string
          hearts: number
        }[]
      }
      get_my_access_escrow: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_creator_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_monthly_revenue: {
        Args: Record<PropertyKey, never>
        Returns: {
          base_usd: number
          commission_usd: number
          creator_usd: number
          entry_fee_usd: number
          month: string
          platform_usd: number
          transaction_count: number
        }[]
      }
      get_my_payout_method: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_holder: string
          account_last4: string
          account_type: string
          bank_name: string
          ltc_address: string
          method: string
          routing_last4: string
          updated_at: string
        }[]
      }
      get_my_revenue_terms: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_vip_store: { Args: Record<PropertyKey, never>; Returns: Json }
      get_records_custodian: {
        Args: Record<PropertyKey, never>
        Returns: {
          compliance_email: string
          custodian_name: string
          inspection_address: string
        }[]
      }
      get_teaser_adaptive: {
        Args: {
          _adaptive_tags: string[]
          _categories: string[]
          _country?: string
          _offset?: number
          _query?: string
        }
        Returns: {
          active_from: string | null
          active_until: string | null
          allow_permanent_buyout: boolean
          bucket: string
          created_at: string
          creator_id: string
          id: string
          library_slot: string
          media_type: string
          storage_path: string
          teaser_frame: string
          title: string
          updated_at: string
          views: number
        }[]
        SetofOptions: {
          from: "*"
          to: "creator_media"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_teaser_categories: {
        Args: {
          _categories: string[]
          _country?: string
          _offset?: number
          _query?: string
        }
        Returns: {
          active_from: string | null
          active_until: string | null
          allow_permanent_buyout: boolean
          bucket: string
          created_at: string
          creator_id: string
          id: string
          library_slot: string
          media_type: string
          storage_path: string
          teaser_frame: string
          title: string
          updated_at: string
          views: number
        }[]
        SetofOptions: {
          from: "*"
          to: "creator_media"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_teaser_page: {
        Args: {
          _country?: string
          _offset?: number
          _query?: string
          _vault: string
        }
        Returns: {
          active_from: string | null
          active_until: string | null
          allow_permanent_buyout: boolean
          bucket: string
          created_at: string
          creator_id: string
          id: string
          library_slot: string
          media_type: string
          storage_path: string
          teaser_frame: string
          title: string
          updated_at: string
          views: number
        }[]
        SetofOptions: {
          from: "*"
          to: "creator_media"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_top_fans: {
        Args: { _creator_id: string }
        Returns: {
          avatar_config: Json
          display_name: string
          fan_id: string
          rank: number
          total_spent: number
        }[]
      }
      get_trending_creators: {
        Args: { _category: string; _country: string; _limit?: number }
        Returns: {
          creator_id: string
          display_name: string
          trend_rank: number
        }[]
      }
      handle_chargeback: {
        Args: { _payment_id: string; _reason: string }
        Returns: boolean
      }
      has_active_entry_pass: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      identity_evidence_is_referenced: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      increment_media_view: { Args: { _media_id: string }; Returns: undefined }
      is_top_fan: {
        Args: { _creator_id: string; _user_id: string }
        Returns: boolean
      }
      mark_custom_request_paid: {
        Args: { _payment_id: string; _request_id: string }
        Returns: boolean
      }
      matches_browsing_categories: {
        Args: { _picks: string[]; _side: string; _tags: string[] }
        Returns: boolean
      }
      my_customer_age_collection_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_customer_entry_offer: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_customer_launch_waitlist: {
        Args: { _action?: string; _country?: string; _language?: string }
        Returns: Json
      }
      my_customer_waitlist_eligibility: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_customer_waitlist_invitation: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_founder_poke: { Args: { _send?: boolean }; Returns: Json }
      my_reaction_setting: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      my_vip_interest: {
        Args: {
          _action?: string
          _pass?: Database["public"]["Enums"]["vip_pass_type"]
        }
        Returns: Json
      }
      participant_object_evidence: {
        Args: { _bucket: string; _path: string }
        Returns: {
          name: string
          updated_at: string
        }[]
      }
      participant_staged_objects: {
        Args: { _offset?: number; _owner: string }
        Returns: {
          bucket: string
          name: string
        }[]
      }
      persona_customer_approved: { Args: { _user: string }; Returns: boolean }
      pilot_facts_ok: { Args: { _facts: Json }; Returns: boolean }
      prepare_year_end_awards: { Args: { _year: number }; Returns: Json }
      record_creator_withdrawal: {
        Args: { _creator: string; _kind: string; _reason: string }
        Returns: string
      }
      record_galaxy_flight: {
        Args: { _country: string; _kills: number; _won: boolean }
        Returns: boolean
      }
      release_creator_access_escrow: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_vip_checkout: { Args: { _checkout: string }; Returns: undefined }
      renew_request_delivery: { Args: { _request_id: string }; Returns: string }
      renew_subscription_atomic: {
        Args: { _expected_expiry: string; _subscription_id: string }
        Returns: string
      }
      request_menu_creator_approved: {
        Args: { _creator: string }
        Returns: boolean
      }
      reserve_vip_checkout: {
        Args: {
          _creator: string
          _pass: Database["public"]["Enums"]["vip_pass_type"]
        }
        Returns: {
          amount_usd: number
          created_at: string
          creator_id: string
          expires_at: string
          id: string
          invoice_started_at: string | null
          invoice_url: string | null
          pass_type: Database["public"]["Enums"]["vip_pass_type"]
          payment_id: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "vip_pass_checkouts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_creator_identity: {
        Args: {
          _confirmed: boolean
          _id: string
          _notes: string
          _status: string
        }
        Returns: string
      }
      review_creator_identity_with_residence: {
        Args: {
          _confirmed: boolean
          _id: string
          _notes: string
          _residence_confirmed: boolean
          _residence_country: string
          _status: string
        }
        Returns: string
      }
      review_dtt_identity: {
        Args: {
          _confirmed: boolean
          _face_confirmed: boolean
          _id: string
          _notes: string
          _residence_confirmed?: boolean
          _residence_country?: string
          _status: string
        }
        Returns: string
      }
      review_participant_content: {
        Args: {
          _confirmed: boolean
          _id: string
          _kind: string
          _notes: string
          _reviewer: string
          _status: string
        }
        Returns: undefined
      }
      review_persona_check: {
        Args: { _notes: string; _status: string; _user: string }
        Returns: undefined
      }
      save_my_adaptive_tags: { Args: { _tags: string[] }; Returns: undefined }
      save_my_browsing_preferences: {
        Args: { _adaptive_tags: string[]; _categories: string[] }
        Returns: Json
      }
      save_my_content_preferences: {
        Args: { _categories: string[] }
        Returns: string[]
      }
      save_my_creator_discovery: {
        Args: { _category: string; _labels: string[] }
        Returns: undefined
      }
      save_my_pilot_card: {
        Args: { _age: string; _bio: string; _interests: string[] }
        Returns: boolean
      }
      save_my_pilot_facts: { Args: { _facts: Json }; Returns: boolean }
      search_creator_adaptive: {
        Args: {
          _adaptive_tags: string[]
          _categories: string[]
          _countries?: string[]
          _offset?: number
          _query: string
        }
        Returns: {
          adaptive_tags: string[] | null
          avatar_config: Json | null
          country: string | null
          created_at: string | null
          display_name: string | null
          profile_photo_path: string | null
          role: string | null
          tags: string[] | null
          user_id: string | null
          vault_side: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "public_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_creator_categories: {
        Args: {
          _categories: string[]
          _countries?: string[]
          _offset?: number
          _query: string
        }
        Returns: {
          adaptive_tags: string[] | null
          avatar_config: Json | null
          country: string | null
          created_at: string | null
          display_name: string | null
          profile_photo_path: string | null
          role: string | null
          tags: string[] | null
          user_id: string | null
          vault_side: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "public_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_creator_page: {
        Args: {
          _countries?: string[]
          _offset?: number
          _query: string
          _vault?: string
        }
        Returns: {
          adaptive_tags: string[] | null
          avatar_config: Json | null
          country: string | null
          created_at: string | null
          display_name: string | null
          profile_photo_path: string | null
          role: string | null
          tags: string[] | null
          user_id: string | null
          vault_side: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "public_profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_performer_index: {
        Args: { _offset?: number; _query: string }
        Returns: {
          content_record_id: string
          creator_id: string
          date_of_birth: string
          indexed_at: string
          legal_name: string
          performer_kind: string
          performer_record_id: string
          recorded_on: string
          stage_aliases: string[]
          storage_path: string
        }[]
      }
      set_active_creator_profile_photo: {
        Args: { _photo_id: string }
        Returns: {
          created_at: string
          creator_id: string
          id: string
          is_active: boolean
          nudity_set_by_admin: boolean
          shows_nudity: boolean
          storage_path: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "creator_profile_photos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_content_reaction: {
        Args: { _emoji: string; _media_id: string }
        Returns: Json
      }
      set_my_account_type: {
        Args: { _account_type: string }
        Returns: {
          account_type: string | null
          adaptive_preferences: string[]
          content_categories: string[] | null
          created_at: string
          customer_preference: string | null
          email: string
          pilot_age_range: string | null
          pilot_bio: string | null
          pilot_facts: NonNullable<Json>
          pilot_interests: string[]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "account_preferences"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_my_active_teaser: {
        Args: { _media_id: string; _period: string }
        Returns: undefined
      }
      set_my_payout_method: {
        Args: {
          _account: string
          _account_holder: string
          _account_type: string
          _bank_name: string
          _ltc: string
          _method: string
          _routing: string
        }
        Returns: boolean
      }
      set_my_profile_backdrop: {
        Args: { _design?: string; _path?: string }
        Returns: undefined
      }
      set_my_reaction_setting: { Args: { _enabled: boolean }; Returns: boolean }
      settle_creator_withdrawal: {
        Args: { _creator: string; _withdrawal: string }
        Returns: number
      }
      shooting_star_candidates: {
        Args: { _country?: string }
        Returns: {
          country: string
          display_name: string
          photo_path: string
        }[]
      }
      shooting_star_photo: { Args: { _handle: string }; Returns: string }
      space_meet_account_ok: { Args: { _uid: string }; Returns: boolean }
      space_meet_advance: { Args: { _creator: string }; Returns: undefined }
      space_meet_allowed: { Args: { _uid: string }; Returns: boolean }
      space_meet_ask: { Args: { _handle: string }; Returns: boolean }
      space_meet_end: { Args: Record<PropertyKey, never>; Returns: undefined }
      space_meet_is_creator: { Args: { _uid: string }; Returns: boolean }
      space_meet_leave: { Args: Record<PropertyKey, never>; Returns: undefined }
      space_meet_report: { Args: { _handle: string }; Returns: boolean }
      space_meet_send: {
        Args: { _body: string; _kind: string; _room: string }
        Returns: boolean
      }
      space_meet_sync: {
        Args: {
          _after: number
          _craft: string
          _handle: string
          _hidden: boolean
          _look: string
          _room: string
        }
        Returns: Json
      }
      space_meet_tags: { Args: { _uid: string }; Returns: string[] }
      space_meet_visible: {
        Args: { _other: string; _viewer: string }
        Returns: boolean
      }
      spend_access_token: { Args: { _user: string }; Returns: string }
      start_customer_waitlist_campaign: {
        Args: { _actor: string }
        Returns: undefined
      }
      submit_creator_identity: {
        Args: {
          _dob: string
          _front: string
          _full_name: string
          _selfie: string
        }
        Returns: string
      }
      submit_creator_identity_v2: {
        Args: {
          _back: string
          _country: string
          _dob: string
          _expires: string
          _front: string
          _full_name: string
          _number: string
          _selfie: string
          _type: string
        }
        Returns: string
      }
      submit_dtt_identity:
        | {
            Args: {
              _audience: string
              _back: string
              _consent: boolean
              _country: string
              _dob: string
              _expires: string
              _face: string
              _front: string
              _full_name: string
              _number: string
              _selfie: string
              _type: string
            }
            Returns: string
          }
        | {
            Args: {
              _audience: string
              _back: string
              _consent: boolean
              _country: string
              _dob: string
              _expires: string
              _face: string
              _front: string
              _full_name: string
              _number: string
              _real_person: boolean
              _selfie: string
              _type: string
            }
            Returns: string
          }
      token_bundle_total: { Args: { _tokens: number }; Returns: number }
      unlock_creator: {
        Args: { _creator_id: string }
        Returns: {
          autorenew: boolean
          created_at: string
          creator_id: string
          creator_name: string | null
          customer_id: string
          expires_at: string
          id: string
          last_renewed_at: string | null
          renewal_count: number
          started_at: string
          status: string
          updated_at: string
          warned_24h: boolean
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unlock_creator_year: {
        Args: { _creator_id: string }
        Returns: {
          autorenew: boolean
          created_at: string
          creator_id: string
          creator_name: string | null
          customer_id: string
          expires_at: string
          id: string
          last_renewed_at: string | null
          renewal_count: number
          started_at: string
          status: string
          updated_at: string
          warned_24h: boolean
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vault_file_is_purchased: { Args: { _name: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "creator" | "customer"
      creator_split_tier:
        | "STANDARD"
        | "FOUNDER"
        | "PRO_VIP"
        | "ELITE_VIP"
        | "MILESTONE_100K"
      vip_pass_type: "NONE" | "PRO_PASS" | "ELITE_PASS"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "creator", "customer"],
      creator_split_tier: [
        "STANDARD",
        "FOUNDER",
        "PRO_VIP",
        "ELITE_VIP",
        "MILESTONE_100K",
      ],
      vip_pass_type: ["NONE", "PRO_PASS", "ELITE_PASS"],
    },
  },
} as const
