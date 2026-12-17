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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_name: string | null
          actor_user_id: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_name?: string | null
          actor_user_id?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_name?: string | null
          actor_user_id?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      automation_settings: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          id: string
          message_template: string
          type: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          id?: string
          message_template?: string
          type: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          id?: string
          message_template?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_dates: {
        Row: {
          all_day: boolean
          company_id: string
          created_at: string
          date: string
          end_time: string | null
          id: string
          reason: string | null
          start_time: string | null
        }
        Insert: {
          all_day?: boolean
          company_id: string
          created_at?: string
          date: string
          end_time?: string | null
          id?: string
          reason?: string | null
          start_time?: string | null
        }
        Update: {
          all_day?: boolean
          company_id?: string
          created_at?: string
          date?: string
          end_time?: string | null
          id?: string
          reason?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_dates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_dates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          cnpj: string | null
          created_at: string
          description: string | null
          email: string | null
          google_maps_url: string | null
          hero_media_type: "image" | "video" | null
          hero_media_url: string | null
          hero_media_urls: string[]
          id: string
          instagram: string | null
          large_party_whatsapp_threshold: number
          logo_url: string | null
          max_guests_per_slot: number | null
          name: string
          opening_hours: Json | null
          payment_methods: Json | null
          reservation_late_tolerance_minutes: number
          phone: string | null
          phone_e164: string | null
          phone_country: string | null
          razao_social: string | null
          reservation_duration: number
          reservation_slot_interval_minutes: number
          responsible_email: string | null
          responsible_name: string | null
          responsible_phone: string | null
          responsible_phone_e164: string | null
          responsible_phone_country: string | null
          slug: string
          status: string
          updated_at: string
          whatsapp: string | null
          whatsapp_e164: string | null
          whatsapp_country: string | null
        }
        Insert: {
          address?: string | null
          cnpj?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          google_maps_url?: string | null
          hero_media_type?: "image" | "video" | null
          hero_media_url?: string | null
          hero_media_urls?: string[]
          id?: string
          instagram?: string | null
          large_party_whatsapp_threshold?: number
          logo_url?: string | null
          max_guests_per_slot?: number | null
          name: string
          opening_hours?: Json | null
          payment_methods?: Json | null
          reservation_late_tolerance_minutes?: number
          phone?: string | null
          phone_e164?: string | null
          phone_country?: string | null
          razao_social?: string | null
          reservation_duration?: number
          reservation_slot_interval_minutes?: number
          responsible_email?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          responsible_phone_e164?: string | null
          responsible_phone_country?: string | null
          slug: string
          status?: string
          updated_at?: string
          whatsapp?: string | null
          whatsapp_e164?: string | null
          whatsapp_country?: string | null
        }
        Update: {
          address?: string | null
          cnpj?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          google_maps_url?: string | null
          hero_media_type?: "image" | "video" | null
          hero_media_url?: string | null
          hero_media_urls?: string[]
          id?: string
          instagram?: string | null
          large_party_whatsapp_threshold?: number
          logo_url?: string | null
          max_guests_per_slot?: number | null
          name?: string
          opening_hours?: Json | null
          payment_methods?: Json | null
          reservation_late_tolerance_minutes?: number
          phone?: string | null
          phone_e164?: string | null
          phone_country?: string | null
          razao_social?: string | null
          reservation_duration?: number
          reservation_slot_interval_minutes?: number
          responsible_email?: string | null
          responsible_name?: string | null
          responsible_phone?: string | null
          responsible_phone_e164?: string | null
          responsible_phone_country?: string | null
          slug?: string
          status?: string
          updated_at?: string
          whatsapp?: string | null
          whatsapp_e164?: string | null
          whatsapp_country?: string | null
        }
        Relationships: []
      }
      company_whatsapp_instances: {
        Row: {
          company_id: string
          created_at: string
          id: string
          instance_name: string
          phone_number: string | null
          status: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          instance_name: string
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          instance_name?: string
          phone_number?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_whatsapp_instances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_whatsapp_instances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          is_read: boolean
          message: string
          read_at: string | null
          title: string
          type: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean
          message: string
          read_at?: string | null
          title: string
          type?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean
          message?: string
          read_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_recipients: {
        Row: {
          company_id: string
          created_at: string
          id: string
          notification_id: string
          read_at: string | null
          recipient_email: string | null
          recipient_name: string
          recipient_roles: string[]
          user_id: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          notification_id: string
          read_at?: string | null
          recipient_email?: string | null
          recipient_name: string
          recipient_roles?: string[]
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          notification_id?: string
          read_at?: string | null
          recipient_email?: string | null
          recipient_name?: string
          recipient_roles?: string[]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_recipients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_recipients_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_id: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          phone_e164: string | null
          phone_country: string | null
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          phone?: string | null
          phone_e164?: string | null
          phone_country?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          phone_e164?: string | null
          phone_country?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_funnel_logs: {
        Row: {
          company_id: string
          created_at: string
          date: string
          id: string
          step: string
          visitor_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          date?: string
          id?: string
          step: string
          visitor_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          date?: string
          id?: string
          step?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_funnel_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_funnel_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_schedule_rule_blocks: {
        Row: {
          availability_mode: string
          created_at: string
          default_duration_minutes: number | null
          id: string
          name: string
          rule_id: string
          sort_order: number
          updated_at: string
          weekdays: number[] | null
        }
        Insert: {
          availability_mode?: string
          created_at?: string
          default_duration_minutes?: number | null
          id?: string
          name?: string
          rule_id: string
          sort_order?: number
          updated_at?: string
          weekdays?: number[] | null
        }
        Update: {
          availability_mode?: string
          created_at?: string
          default_duration_minutes?: number | null
          id?: string
          name?: string
          rule_id?: string
          sort_order?: number
          updated_at?: string
          weekdays?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "reservation_schedule_rule_blocks_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "reservation_schedule_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_schedule_rule_slots: {
        Row: {
          block_id: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          is_full: boolean
          max_guests_per_slot: number | null
          max_party_size_per_reservation: number | null
          max_reservations_per_slot: number | null
          online_quota_percent: number | null
          rule_id: string
          sort_order: number
          time: string
        }
        Insert: {
          block_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          is_full?: boolean
          max_guests_per_slot?: number | null
          max_party_size_per_reservation?: number | null
          max_reservations_per_slot?: number | null
          online_quota_percent?: number | null
          rule_id: string
          sort_order?: number
          time: string
        }
        Update: {
          block_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          is_full?: boolean
          max_guests_per_slot?: number | null
          max_party_size_per_reservation?: number | null
          max_reservations_per_slot?: number | null
          online_quota_percent?: number | null
          rule_id?: string
          sort_order?: number
          time?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_schedule_rule_slots_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "reservation_schedule_rule_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_schedule_rule_slots_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "reservation_schedule_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_schedule_rules: {
        Row: {
          archived_at: string | null
          availability_mode: string
          company_id: string
          created_at: string
          default_duration_minutes: number | null
          enabled: boolean
          end_date: string | null
          id: string
          max_party_size_per_reservation: number | null
          name: string
          priority: number
          publish_at: string | null
          scope: string
          start_date: string | null
          updated_at: string
          weekdays: number[] | null
        }
        Insert: {
          archived_at?: string | null
          availability_mode?: string
          company_id: string
          created_at?: string
          default_duration_minutes?: number | null
          enabled?: boolean
          end_date?: string | null
          id?: string
          max_party_size_per_reservation?: number | null
          name: string
          priority?: number
          publish_at?: string | null
          scope: string
          start_date?: string | null
          updated_at?: string
          weekdays?: number[] | null
        }
        Update: {
          archived_at?: string | null
          availability_mode?: string
          company_id?: string
          created_at?: string
          default_duration_minutes?: number | null
          enabled?: boolean
          end_date?: string | null
          id?: string
          max_party_size_per_reservation?: number | null
          name?: string
          priority?: number
          publish_at?: string | null
          scope?: string
          start_date?: string | null
          updated_at?: string
          weekdays?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "reservation_schedule_rules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_schedule_rules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          applied_schedule_rule_id: string | null
          company_id: string
          created_at: string
          created_in_mode: string | null
          date: string
          duration_minutes: number
          guest_birthdate: string | null
          guest_email: string | null
          guest_name: string
          guest_phone: string
          guest_phone_e164: string | null
          guest_phone_country: string | null
          id: string
          notes: string | null
          occasion: string | null
          party_size: number
          status: string
          table_id: string | null
          time: string
          updated_at: string
          visitor_id: string | null
        }
        Insert: {
          applied_schedule_rule_id?: string | null
          company_id: string
          created_at?: string
          created_in_mode?: string | null
          date: string
          duration_minutes?: number
          guest_birthdate?: string | null
          guest_email?: string | null
          guest_name: string
          guest_phone: string
          guest_phone_e164: string | null
          guest_phone_country: string | null
          id?: string
          notes?: string | null
          occasion?: string | null
          party_size?: number
          status?: string
          table_id?: string | null
          time: string
          updated_at?: string
          visitor_id?: string | null
        }
        Update: {
          applied_schedule_rule_id?: string | null
          company_id?: string
          created_at?: string
          created_in_mode?: string | null
          date?: string
          duration_minutes?: number
          guest_birthdate?: string | null
          guest_email?: string | null
          guest_name?: string
          guest_phone?: string
          guest_phone_e164?: string | null
          guest_phone_country?: string | null
          id?: string
          notes?: string | null
          occasion?: string | null
          party_size?: number
          status?: string
          table_id?: string | null
          time?: string
          updated_at?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reservations_applied_schedule_rule_id_fkey"
            columns: ["applied_schedule_rule_id"]
            isOneToOne: false
            referencedRelation: "reservation_schedule_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "restaurant_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tables: {
        Row: {
          capacity: number
          company_id: string
          created_at: string
          id: string
          number: number
          section: string
          status: string
          updated_at: string
        }
        Insert: {
          capacity?: number
          company_id: string
          created_at?: string
          id?: string
          number: number
          section?: string
          status?: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          company_id?: string
          created_at?: string
          id?: string
          number?: number
          section?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tables_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_tables_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string | null
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          company_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          company_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist: {
        Row: {
          called_at: string | null
          company_id: string
          created_at: string
          expired_at: string | null
          guest_name: string
          guest_phone: string
          guest_phone_e164: string | null
          guest_phone_country: string | null
          id: string
          notes: string | null
          party_size: number
          position: number
          seated_at: string | null
          status: string
          tracking_code: string
          updated_at: string
        }
        Insert: {
          called_at?: string | null
          company_id: string
          created_at?: string
          expired_at?: string | null
          guest_name: string
          guest_phone: string
          guest_phone_e164: string | null
          guest_phone_country: string | null
          id?: string
          notes?: string | null
          party_size?: number
          position?: number
          seated_at?: string | null
          status?: string
          tracking_code?: string
          updated_at?: string
        }
        Update: {
          called_at?: string | null
          company_id?: string
          created_at?: string
          expired_at?: string | null
          guest_name?: string
          guest_phone?: string
          guest_phone_e164?: string | null
          guest_phone_country?: string | null
          id?: string
          notes?: string | null
          party_size?: number
          position?: number
          seated_at?: string | null
          status?: string
          tracking_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_configs: {
        Row: {
          company_id: string
          created_at: string
          enabled: boolean
          events: Json
          id: string
          secret: string | null
          updated_at: string
          url: string
        }
        Insert: {
          company_id: string
          created_at?: string
          enabled?: boolean
          events?: Json
          id?: string
          secret?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          company_id?: string
          created_at?: string
          enabled?: boolean
          events?: Json
          id?: string
          secret?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_configs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_configs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_message_logs: {
        Row: {
          company_id: string
          created_at: string
          error_details: string | null
          id: string
          message: string
          phone: string
          reservation_id: string | null
          status: string
          type: string
        }
        Insert: {
          company_id: string
          created_at?: string
          error_details?: string | null
          id?: string
          message: string
          phone: string
          reservation_id?: string | null
          status?: string
          type?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          error_details?: string | null
          id?: string
          message?: string
          phone?: string
          reservation_id?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_logs_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_message_queue: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          error_details: string | null
          expires_at: string
          id: string
          last_attempt_at: string | null
          max_attempts: number
          message: string
          phone: string
          phone_e164: string | null
          phone_country: string | null
          reservation_id: string | null
          status: string
          type: string
        }
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          error_details?: string | null
          expires_at?: string
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          message: string
          phone: string
          phone_e164: string | null
          phone_country: string | null
          reservation_id?: string | null
          status?: string
          type?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          error_details?: string | null
          expires_at?: string
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          message?: string
          phone?: string
          phone_e164?: string | null
          phone_country?: string | null
          reservation_id?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_message_queue_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_queue_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_message_queue_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      companies_public: {
        Row: {
          address: string | null
          description: string | null
          google_maps_url: string | null
          hero_media_type: "image" | "video" | null
          hero_media_url: string | null
          hero_media_urls: string[] | null
          id: string | null
          instagram: string | null
          large_party_whatsapp_threshold: number | null
          logo_url: string | null
          max_guests_per_slot: number | null
          name: string | null
          opening_hours: Json | null
          payment_methods: Json | null
          reservation_late_tolerance_minutes: number | null
          phone: string | null
          reservation_duration: number | null
          slug: string | null
          status: string | null
          whatsapp: string | null
        }
        Insert: {
          address?: string | null
          description?: string | null
          google_maps_url?: string | null
          hero_media_type?: "image" | "video" | null
          hero_media_url?: string | null
          hero_media_urls?: string[] | null
          id?: string | null
          instagram?: string | null
          large_party_whatsapp_threshold?: number | null
          logo_url?: string | null
          max_guests_per_slot?: number | null
          name?: string | null
          opening_hours?: Json | null
          payment_methods?: Json | null
          reservation_late_tolerance_minutes?: number | null
          phone?: string | null
          reservation_duration?: number | null
          slug?: string | null
          status?: string | null
          whatsapp?: string | null
        }
        Update: {
          address?: string | null
          description?: string | null
          google_maps_url?: string | null
          hero_media_type?: "image" | "video" | null
          hero_media_url?: string | null
          hero_media_urls?: string[] | null
          id?: string | null
          instagram?: string | null
          large_party_whatsapp_threshold?: number | null
          logo_url?: string | null
          max_guests_per_slot?: number | null
          name?: string | null
          opening_hours?: Json | null
          payment_methods?: Json | null
          reservation_late_tolerance_minutes?: number | null
          phone?: string | null
          reservation_duration?: number | null
          slug?: string | null
          status?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      archive_reservation_schedule_rule: {
        Args: { _rule_id: string }
        Returns: undefined
      }
      create_public_reservation: {
        Args: { _reservation: Json; _status?: string }
        Returns: Database["public"]["Tables"]["reservations"]["Row"]
      }
      get_company_notifications: {
        Args: { _company_id: string; _limit?: number }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          image_url: string | null
          is_read: boolean
          message: string
          read_at: string | null
          title: string
          type: string
        }[]
      }
      get_company_status_by_slug: {
        Args: { _slug: string }
        Returns: {
          name: string
          phone: string
          status: string
          whatsapp: string
        }[]
      }
      get_public_reservation_schedule: {
        Args: { _company_id: string; _date: string }
        Returns: {
          availability_mode: string
          block_id: string | null
          block_name: string | null
          default_duration_minutes: number | null
          publish_at: string | null
          rule_id: string | null
          rule_name: string | null
          max_party_size_per_reservation: number | null
          slots: Json
          source: string
        }[]
      }
      get_occupied_table_ids: {
        Args: { _company_id: string; _date: string; _time: string }
        Returns: string[]
      }
      get_notification_delivery_summaries: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_read_at: string | null
          notification_id: string
          read_count: number
          recipient_count: number
        }[]
      }
      get_notification_recipient_statuses: {
        Args: { _notification_id: string }
        Returns: {
          email: string | null
          full_name: string
          read_at: string | null
          roles: string[]
          user_id: string | null
        }[]
      }
      get_public_reservation_availability: {
        Args: { _company_id: string; _date: string; _party_size: number }
        Returns: {
          availability_mode: string
          available: boolean
          available_tables: number
          duration_minutes: number
          max_guests_per_slot: number | null
          max_party_size_per_reservation: number | null
          max_reservations_per_slot: number | null
          occupied_tables: number
          reservation_count: number
          time_slot: string
          total_guests: number
          total_tables: number
          unavailable_reason: string | null
        }[]
      }
      get_panel_reservation_online_quota_remaining: {
        Args: { _company_id: string; _date: string; _time: string; _reservation_id?: string }
        Returns: number | null
      }
      get_reservation_count_by_slot: {
        Args: { _company_id: string; _date: string; _time: string }
        Returns: number
      }
      get_slot_occupancy: {
        Args: { _company_id: string; _date: string }
        Returns: {
          occupied_tables: number
          time_slot: string
          total_guests: number
        }[]
      }
      get_waitlist_ahead_count: {
        Args: { _company_id: string; _position: number }
        Returns: number
      }
      get_waitlist_avg_wait: { Args: { _company_id: string }; Returns: number }
      get_waitlist_by_tracking_code: {
        Args: { _tracking_code: string }
        Returns: {
          called_at: string | null
          company_id: string
          created_at: string
          expired_at: string | null
          guest_name: string
          guest_phone: string
          id: string
          notes: string | null
          party_size: number
          position: number
          seated_at: string | null
          status: string
          tracking_code: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "waitlist"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role_in_company: {
        Args: {
          _company_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_notifications_read: {
        Args: { _notification_ids: string[] }
        Returns: number
      }
      upsert_reservation_schedule_rule: {
        Args: {
          _blocks?: Json
          _company_id: string
          _enabled?: boolean
          _end_date?: string
          _name: string
          _publish_at?: string | null
          _priority?: number
          _rule_id?: string
          _scope: string
          _start_date?: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "superadmin" | "support" | "admin" | "operator"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["superadmin", "support", "admin", "operator"],
    },
  },
} as const
