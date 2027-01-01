// GENERATED FILE — DO NOT EDIT.
// Regenerate with: pnpm db:types (Supabase linked schema, see supabase/migrations).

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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      android_tester_attempts: {
        Row: {
          created_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
        }
        Update: {
          created_at?: string
        }
        Relationships: []
      }
      android_testers: {
        Row: {
          created_at: string
          email: string
          invited_at: string | null
          privacy_version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          invited_at?: string | null
          privacy_version: string
        }
        Update: {
          created_at?: string
          email?: string
          invited_at?: string | null
          privacy_version?: string
        }
        Relationships: []
      }
      card_bans: {
        Row: {
          card_id: string
          created_at: string
          effective_on: string
          format: string
          id: string
          source_note: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          effective_on: string
          format?: string
          id?: string
          source_note?: string | null
          updated_at?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          effective_on?: string
          format?: string
          id?: string
          source_note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_bans_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      card_errata: {
        Row: {
          card_id: string
          created_at: string
          effective_on: string | null
          id: string
          manually_edited: boolean
          new_text: string
          previous_text: string
          source: Database["public"]["Enums"]["catalog_source"]
          source_note: string | null
          status: Database["public"]["Enums"]["catalog_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          effective_on?: string | null
          id?: string
          manually_edited?: boolean
          new_text: string
          previous_text: string
          source?: Database["public"]["Enums"]["catalog_source"]
          source_note?: string | null
          status?: Database["public"]["Enums"]["catalog_status"]
          updated_at?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          effective_on?: string | null
          id?: string
          manually_edited?: boolean
          new_text?: string
          previous_text?: string
          source?: Database["public"]["Enums"]["catalog_source"]
          source_note?: string | null
          status?: Database["public"]["Enums"]["catalog_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_errata_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      card_printings: {
        Row: {
          alt_art: boolean
          artist: string | null
          card_id: string
          code: string
          collector_number: string
          created_at: string
          image_url: string | null
          manually_edited: boolean
          orientation: string
          overnumbered: boolean
          printed_text: string
          promo: boolean
          rarity: string | null
          riftcodex_id: string | null
          set_code: string
          signed: boolean
          source: Database["public"]["Enums"]["catalog_source"]
          status: Database["public"]["Enums"]["catalog_status"]
          storage_path: string | null
          updated_at: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          alt_art?: boolean
          artist?: string | null
          card_id: string
          code: string
          collector_number: string
          created_at?: string
          image_url?: string | null
          manually_edited?: boolean
          orientation?: string
          overnumbered?: boolean
          printed_text?: string
          promo?: boolean
          rarity?: string | null
          riftcodex_id?: string | null
          set_code: string
          signed?: boolean
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          storage_path?: string | null
          updated_at?: string
          variant?: string
        }
        Update: {
          alt_art?: boolean
          artist?: string | null
          card_id?: string
          code?: string
          collector_number?: string
          created_at?: string
          image_url?: string | null
          manually_edited?: boolean
          orientation?: string
          overnumbered?: boolean
          printed_text?: string
          promo?: boolean
          rarity?: string | null
          riftcodex_id?: string | null
          set_code?: string
          signed?: boolean
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          storage_path?: string | null
          updated_at?: string
          variant?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_printings_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_printings_set_code_fkey"
            columns: ["set_code"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["code"]
          },
        ]
      }
      cards: {
        Row: {
          created_at: string
          current_text: string
          domains: string[]
          energy: number | null
          id: string
          manually_edited: boolean
          might: number | null
          name: string
          name_key: string
          power: number | null
          source: Database["public"]["Enums"]["catalog_source"]
          status: Database["public"]["Enums"]["catalog_status"]
          supertype: string | null
          tags: string[]
          type: Database["public"]["Enums"]["card_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_text?: string
          domains?: string[]
          energy?: number | null
          id?: string
          manually_edited?: boolean
          might?: number | null
          name: string
          name_key: string
          power?: number | null
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          supertype?: string | null
          tags?: string[]
          type: Database["public"]["Enums"]["card_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_text?: string
          domains?: string[]
          energy?: number | null
          id?: string
          manually_edited?: boolean
          might?: number | null
          name?: string
          name_key?: string
          power?: number | null
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          supertype?: string | null
          tags?: string[]
          type?: Database["public"]["Enums"]["card_type"]
          updated_at?: string
        }
        Relationships: []
      }
      catalog_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      catalog_meta: {
        Row: {
          id: boolean
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          updated_at?: string
          version?: number
        }
        Update: {
          id?: boolean
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      catalog_overrides: {
        Row: {
          created_at: string
          field: string
          id: string
          note: string | null
          riftcodex_id: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field: string
          id?: string
          note?: string | null
          riftcodex_id: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          field?: string
          id?: string
          note?: string | null
          riftcodex_id?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      contact_attempts: {
        Row: {
          created_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
        }
        Update: {
          created_at?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          read_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          read_at?: string | null
        }
        Relationships: []
      }
      deck_versions: {
        Row: {
          archived_at: string | null
          created_at: string
          deck_id: string
          id: string
          list: NonNullable<Json>
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          deck_id: string
          id?: string
          list: NonNullable<Json>
          owner_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          deck_id?: string
          id?: string
          list?: NonNullable<Json>
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deck_versions_deck_id_owner_id_fkey"
            columns: ["deck_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      decks: {
        Row: {
          archived_at: string | null
          bench: NonNullable<Json>
          created_at: string
          current_version_id: string | null
          id: string
          import_source: string
          name: string
          owner_id: string
          source_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bench?: NonNullable<Json>
          created_at?: string
          current_version_id?: string | null
          id?: string
          import_source: string
          name: string
          owner_id?: string
          source_code?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          bench?: NonNullable<Json>
          created_at?: string
          current_version_id?: string | null
          id?: string
          import_source?: string
          name?: string
          owner_id?: string
          source_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "decks_current_version_fkey"
            columns: ["id", "current_version_id"]
            isOneToOne: false
            referencedRelation: "deck_versions"
            referencedColumns: ["deck_id", "id"]
          },
        ]
      }
      feedback: {
        Row: {
          body: string
          created_at: string
          headline: string
          id: string
          notice_request: number | null
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          headline: string
          id?: string
          notice_request?: number | null
          read_at?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          headline?: string
          id?: string
          notice_request?: number | null
          read_at?: string | null
        }
        Relationships: []
      }
      feedback_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback_submissions: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      games: {
        Row: {
          created_at: string
          ended_at: string | null
          events: NonNullable<Json>
          game_index: number
          id: string
          match_id: string
          notes: string | null
          scores_at_end: NonNullable<Json>
          started_at: string
          user_id: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          events?: NonNullable<Json>
          game_index: number
          id: string
          match_id: string
          notes?: string | null
          scores_at_end: NonNullable<Json>
          started_at: string
          user_id?: string
          winner_id?: string | null
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          events?: NonNullable<Json>
          game_index?: number
          id?: string
          match_id?: string
          notes?: string | null
          scores_at_end?: NonNullable<Json>
          started_at?: string
          user_id?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "games_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_room_attempts: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      match_rooms: {
        Row: {
          best_of: number
          code: string | null
          code_expires_at: string
          created_at: string
          delivered_at: string | null
          guest_deck_version_id: string | null
          guest_id: string | null
          guest_legend: Json | null
          guest_match_id: string | null
          guest_ready: boolean
          guest_share: boolean
          host_id: string
          host_legend: Json | null
          host_match_id: string | null
          host_share: boolean
          id: string
          rematch_of: string | null
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          best_of?: number
          code?: string | null
          code_expires_at?: string
          created_at?: string
          delivered_at?: string | null
          guest_deck_version_id?: string | null
          guest_id?: string | null
          guest_legend?: Json | null
          guest_match_id?: string | null
          guest_ready?: boolean
          guest_share?: boolean
          host_id: string
          host_legend?: Json | null
          host_match_id?: string | null
          host_share?: boolean
          id?: string
          rematch_of?: string | null
          started_at?: string | null
        }
        Update: {
          best_of?: number
          code?: string | null
          code_expires_at?: string
          created_at?: string
          delivered_at?: string | null
          guest_deck_version_id?: string | null
          guest_id?: string | null
          guest_legend?: Json | null
          guest_match_id?: string | null
          guest_ready?: boolean
          guest_share?: boolean
          host_id?: string
          host_legend?: Json | null
          host_match_id?: string | null
          host_share?: boolean
          id?: string
          rematch_of?: string | null
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_rooms_guest_id_guest_deck_version_id_fkey"
            columns: ["guest_id", "guest_deck_version_id"]
            isOneToOne: false
            referencedRelation: "deck_versions"
            referencedColumns: ["owner_id", "id"]
          },
          {
            foreignKeyName: "match_rooms_rematch_of_fkey"
            columns: ["rematch_of"]
            isOneToOne: false
            referencedRelation: "match_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          best_of: number
          clock_paused_ms: number
          created_at: string
          deck_version_id: string | null
          ended_at: string
          guest_user_ids: string[]
          host_user_id: string | null
          id: string
          notes: string | null
          players: NonNullable<Json>
          started_at: string
          time_limit_seconds: number | null
          user_id: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          best_of: number
          clock_paused_ms?: number
          created_at?: string
          deck_version_id?: string | null
          ended_at: string
          guest_user_ids?: string[]
          host_user_id?: string | null
          id: string
          notes?: string | null
          players: NonNullable<Json>
          started_at: string
          time_limit_seconds?: number | null
          user_id?: string
          winner_id?: string | null
        }
        Update: {
          best_of?: number
          clock_paused_ms?: number
          created_at?: string
          deck_version_id?: string | null
          ended_at?: string
          guest_user_ids?: string[]
          host_user_id?: string | null
          id?: string
          notes?: string | null
          players?: NonNullable<Json>
          started_at?: string
          time_limit_seconds?: number | null
          user_id?: string
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_deck_version_fkey"
            columns: ["user_id", "deck_version_id"]
            isOneToOne: false
            referencedRelation: "deck_versions"
            referencedColumns: ["owner_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          default_deck_id: string | null
          display_name: string
          id: string
          legend_art: NonNullable<Json>
          onboarded_at: string | null
          scoring_mode: string
          share_decks: boolean
          updated_at: string
          username: string
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_deck_id?: string | null
          display_name: string
          id: string
          legend_art?: NonNullable<Json>
          onboarded_at?: string | null
          scoring_mode?: string
          share_decks?: boolean
          updated_at?: string
          username: string
          username_changed_at?: string | null
        }
        Update: {
          created_at?: string
          default_deck_id?: string | null
          display_name?: string
          id?: string
          legend_art?: NonNullable<Json>
          onboarded_at?: string | null
          scoring_mode?: string
          share_decks?: boolean
          updated_at?: string
          username?: string
          username_changed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_deck_fkey"
            columns: ["default_deck_id", "id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      push_devices: {
        Row: {
          last_request: number | null
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_request?: number | null
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          last_request?: number | null
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reserved_names: {
        Row: {
          name: string
        }
        ComputedFields: never
        Insert: {
          name: string
        }
        Update: {
          name?: string
        }
        Relationships: []
      }
      sets: {
        Row: {
          code: string
          created_at: string
          deck_code_set_id: number | null
          manually_edited: boolean
          name: string
          released_on: string | null
          source: Database["public"]["Enums"]["catalog_source"]
          status: Database["public"]["Enums"]["catalog_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          deck_code_set_id?: number | null
          manually_edited?: boolean
          name: string
          released_on?: string | null
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deck_code_set_id?: number | null
          manually_edited?: boolean
          name?: string
          released_on?: string | null
          source?: Database["public"]["Enums"]["catalog_source"]
          status?: Database["public"]["Enums"]["catalog_status"]
          updated_at?: string
        }
        Relationships: []
      }
      sideboard_plans: {
        Row: {
          cards_in: NonNullable<Json>
          cards_out: NonNullable<Json>
          created_at: string
          deck_id: string
          domains: string[]
          going_second: Json | null
          id: string
          legend: string | null
          name: string
          notes: string | null
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cards_in?: NonNullable<Json>
          cards_out?: NonNullable<Json>
          created_at?: string
          deck_id: string
          domains?: string[]
          going_second?: Json | null
          id?: string
          legend?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          updated_at?: string
        }
        Update: {
          cards_in?: NonNullable<Json>
          cards_out?: NonNullable<Json>
          created_at?: string
          deck_id?: string
          domains?: string[]
          going_second?: Json | null
          id?: string
          legend?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sideboard_plans_deck_id_owner_id_fkey"
            columns: ["deck_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      waitlist: {
        Row: {
          android_requested_at: string | null
          android_token: string
          created_at: string
          email: string
          privacy_version: string
        }
        ComputedFields: never
        Insert: {
          android_requested_at?: string | null
          android_token?: string
          created_at?: string
          email: string
          privacy_version: string
        }
        Update: {
          android_requested_at?: string | null
          android_token?: string
          created_at?: string
          email?: string
          privacy_version?: string
        }
        Relationships: []
      }
      waitlist_attempts: {
        Row: {
          created_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
        }
        Update: {
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_match_deck: {
        Args: { p_deck_version_id: string; p_match_id: string }
        Returns: boolean
      }
      android_tester_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      announce_feedback: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      bump_catalog_version: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      claim_username: { Args: { p_username: string }; Returns: string }
      complete_onboarding: {
        Args: { p_display_name: string; p_username: string }
        Returns: string
      }
      copy_match_to_guest: { Args: { p_room: string }; Returns: boolean }
      create_deck: {
        Args: {
          p_import_source: string
          p_list: Json
          p_name: string
          p_source_code: string
        }
        Returns: string
      }
      create_match_room: {
        Args: { p_best_of: number; p_legend?: Json; p_match_id?: string }
        Returns: Json
      }
      delete_deck: { Args: { p_deck_id: string }; Returns: undefined }
      delete_deck_version: {
        Args: { p_version_id: string }
        Returns: undefined
      }
      delete_decks: { Args: { p_deck_ids: string[] }; Returns: number }
      delete_feedback: { Args: { p_ids: string[] }; Returns: number }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      deliver_match_room: {
        Args: { p_match_id: string; p_room: string; p_share: boolean }
        Returns: boolean
      }
      feedback_unread_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      insert_seed_profile: {
        Args: { p_display_name: string; p_uid: string }
        Returns: undefined
      }
      is_catalog_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_deck_list: { Args: { p_list: Json }; Returns: boolean }
      is_feedback_admin: { Args: { p_uid: string }; Returns: boolean }
      is_name_reserved: { Args: { p_name: string }; Returns: boolean }
      is_username_available: { Args: { p_username: string }; Returns: string }
      join_android_test: {
        Args: { p_email: string; p_privacy_version: string }
        Returns: string
      }
      join_match_room: { Args: { p_code: string }; Returns: Json }
      join_waitlist: {
        Args: { p_email: string; p_privacy_version: string }
        Returns: string
      }
      leave_match_room: { Args: { p_room: string }; Returns: undefined }
      list_feedback: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          created_at: string
          headline: string
          id: string
          read_at: string
        }[]
      }
      match_opponent: { Args: { p_match_id: string }; Returns: Json }
      match_room: { Args: { p_room: string }; Returns: Json }
      new_room_code: { Args: Record<PropertyKey, never>; Returns: string }
      other_side: { Args: { p_id: string }; Returns: string }
      ready_match_room: {
        Args: {
          p_deck_version_id?: string
          p_legend?: Json
          p_room: string
          p_share?: boolean
        }
        Returns: boolean
      }
      register_push_device: { Args: { p_token: string }; Returns: boolean }
      remove_push_device: { Args: { p_token: string }; Returns: undefined }
      request_android_email: { Args: { p_token: string }; Returns: string }
      require_account: { Args: Record<PropertyKey, never>; Returns: string }
      room_json: {
        Args: {
          p_uid: string
          r: Omit<
            Database["public"]["Tables"]["match_rooms"]["Row"],
            Database["public"]["Tables"]["match_rooms"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      room_legend: { Args: { p_legend: Json }; Returns: Json }
      seed_display_name: {
        Args: { p_email: string; p_meta: Json }
        Returns: string
      }
      set_feedback_read: {
        Args: { p_ids: string[]; p_read: boolean }
        Returns: number
      }
      set_room_legend: {
        Args: { p_legend?: Json; p_room: string }
        Returns: undefined
      }
      set_username: {
        Args: { p_uid: string; p_username: string }
        Returns: string
      }
      share_match_deck: {
        Args: { p_match_id: string; p_share: boolean }
        Returns: boolean
      }
      start_match_room: {
        Args: {
          p_best_of: number
          p_legend?: Json
          p_match_id: string
          p_room: string
          p_share?: boolean
        }
        Returns: boolean
      }
      submit_contact: {
        Args: { p_email: string; p_message: string; p_name: string }
        Returns: string
      }
      submit_feedback: {
        Args: { p_body: string; p_headline: string }
        Returns: string
      }
      unready_match_room: { Args: { p_room: string }; Returns: boolean }
      update_deck_list: {
        Args: { p_deck_id: string; p_list: Json }
        Returns: string
      }
      username_status: {
        Args: { p_self: string; p_username: string }
        Returns: string
      }
    }
    Enums: {
      card_type: "Legend" | "Unit" | "Spell" | "Gear" | "Battlefield" | "Rune"
      catalog_source: "riftcodex" | "manual" | "riot"
      catalog_status: "spoiler" | "released"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      card_type: ["Legend", "Unit", "Spell", "Gear", "Battlefield", "Rune"],
      catalog_source: ["riftcodex", "manual", "riot"],
      catalog_status: ["spoiler", "released"],
    },
  },
} as const
