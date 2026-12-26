export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      lead_bookings: {
        Row: {
          id: string
          organization_id: string
          lead_id: string
          reply_thread_id: string | null
          source: string
          google_event_id: string | null
          event_summary: string
          location_text: string
          starts_at: string
          ends_at: string
          timezone: string
          status: string
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          lead_id: string
          reply_thread_id?: string | null
          source: string
          google_event_id?: string | null
          event_summary: string
          location_text: string
          starts_at: string
          ends_at: string
          timezone?: string
          status: string
          created_by?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          lead_id?: string
          reply_thread_id?: string | null
          source?: string
          google_event_id?: string | null
          event_summary?: string
          location_text?: string
          starts_at?: string
          ends_at?: string
          timezone?: string
          status?: string
          created_by?: string
          created_at?: string
        }
        Relationships: []
      }
      lead_reply_threads: {
        Row: {
          id: string
          organization_id: string
          lead_id: string | null
          gmail_thread_id: string | null
          latest_gmail_message_id: string | null
          rfc_id: string | null
          channel: string
          sender_email: string
          subject: string
          snippet: string
          body_plain: string
          classification: string
          disposition: string | null
          received_at: string
          reviewed_at: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          lead_id?: string | null
          gmail_thread_id?: string | null
          latest_gmail_message_id?: string | null
          rfc_id?: string | null
          channel: string
          sender_email?: string
          subject?: string
          snippet?: string
          body_plain?: string
          classification: string
          disposition?: string | null
          received_at: string
          reviewed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          lead_id?: string | null
          gmail_thread_id?: string | null
          latest_gmail_message_id?: string | null
          rfc_id?: string | null
          channel?: string
          sender_email?: string
          subject?: string
          snippet?: string
          body_plain?: string
          classification?: string
          disposition?: string | null
          received_at?: string
          reviewed_at?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      agent_tasks: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          version: number
          kind: string
          job_id: string
          idempotency_key: string
          timeout_seconds: number
          max_tokens: number
          status: string
          unknown_outcome: boolean
          worker_id: string | null
          lease: string | null
          lease_until: string | null
          created_at: string
          finished_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          version?: number
          kind?: string
          job_id: string
          idempotency_key: string
          timeout_seconds?: number
          max_tokens?: number
          status?: string
          unknown_outcome?: boolean
          worker_id?: string | null
          lease?: string | null
          lease_until?: string | null
          created_at?: string
          finished_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          version?: number
          kind?: string
          job_id?: string
          idempotency_key?: string
          timeout_seconds?: number
          max_tokens?: number
          status?: string
          unknown_outcome?: boolean
          worker_id?: string | null
          lease?: string | null
          lease_until?: string | null
          created_at?: string
          finished_at?: string | null
        }
        Relationships: []
      }
      connection_links: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          provider_kind: string
          token_hash: string
          created_at: string
          expires_at: string
          used_at: string | null
          revoked_at: string | null
          expiry_logged: boolean
          desktop_poll_hash: string | null
          device_secret_hash: string | null
          device_name: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          provider_kind: string
          token_hash: string
          created_at?: string
          expires_at?: string
          used_at?: string | null
          revoked_at?: string | null
          expiry_logged?: boolean
          desktop_poll_hash?: string | null
          device_secret_hash?: string | null
          device_name?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          provider_kind?: string
          token_hash?: string
          created_at?: string
          expires_at?: string
          used_at?: string | null
          revoked_at?: string | null
          expiry_logged?: boolean
          desktop_poll_hash?: string | null
          device_secret_hash?: string | null
          device_name?: string | null
        }
        Relationships: []
      }
      model_assignments: {
        Row: {
          organization_id: string
          user_id: string
          batch_provider: string
          mobile_provider: string
          headless_8k: boolean
          muse_manual: string
          source: string
        }
        Insert: {
          organization_id: string
          user_id: string
          batch_provider?: string
          mobile_provider?: string
          headless_8k?: boolean
          muse_manual?: string
          source?: string
        }
        Update: {
          organization_id?: string
          user_id?: string
          batch_provider?: string
          mobile_provider?: string
          headless_8k?: boolean
          muse_manual?: string
          source?: string
        }
        Relationships: []
      }
      model_connections: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          provider_kind: string
          base_url: string
          model_id: string
          encrypted_key: string | null
          usage_enabled: boolean
          verified_at: string
          revision: number
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          provider_kind: string
          base_url: string
          model_id: string
          encrypted_key?: string | null
          usage_enabled?: boolean
          verified_at?: string
          revision?: number
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          provider_kind?: string
          base_url?: string
          model_id?: string
          encrypted_key?: string | null
          usage_enabled?: boolean
          verified_at?: string
          revision?: number
          created_at?: string
        }
        Relationships: []
      }
      paired_workers: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          name: string
          secret_hash: string
          hardware: string
          last_heartbeat: string | null
          revoked_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          name: string
          secret_hash: string
          hardware?: string
          last_heartbeat?: string | null
          revoked_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          name?: string
          secret_hash?: string
          hardware?: string
          last_heartbeat?: string | null
          revoked_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      agent_memory: {Row:{organization_id:string;asset:Json;revision:number;updated_by:string|null;updated_at:string};Insert:never;Update:never;Relationships:[]};
      suppressions: { Row: {id:string;organization_id:string;to_email:string;reason:string;created_by:string;created_at:string};Insert:{id?:string;organization_id:string;to_email:string;reason?:string;created_by?:string;created_at?:string};Update:never;Relationships:[] };
      outreach_logs: { Row: {id:string;organization_id:string;lead_id:string;attempt_id:string;phase:string;provider_message_id:string|null;thread_id:string|null;approved_payload_hash:string;approved_by:string;status:string;created_at:string};Insert:never;Update:never;Relationships:[] };

      studio_references: {Row:{id:string;organization_id:string;name:string;kind:string;source_filename:string;sha256:string;document:Json;ratio:string|null;created_at:string};Insert:{id?:string;organization_id:string;name:string;kind:string;source_filename:string;sha256:string;document:Json;ratio?:string|null;created_at?:string};Update:never;Relationships:[]};
      workspace_blueprints: { Row: {identity: Json;organization_id: string;preset: string;industry: string;goals: string[];team_size: string;tips: boolean;navigation: Json;revision: number;updated_at: string}; Insert: {identity?: Json;organization_id: string;preset: string;industry?: string;goals: string[];team_size: string;tips?: boolean;navigation: Json;revision?: number;updated_at?: string}; Update: Partial<{identity: Json;organization_id: string;preset: string;industry: string;goals: string[];team_size: string;tips: boolean;navigation: Json;revision: number;updated_at: string}>; Relationships: [] };
      production_orders: { Row: {id: string;organization_id: string;name: string;work_center: string;quantity: number;due_on: string;status: string;created_at: string}; Insert: {id?: string;organization_id: string;name: string;work_center?: string;quantity: number;due_on: string;status?: string;created_at?: string}; Update: Partial<{id: string;organization_id: string;name: string;work_center: string;quantity: number;due_on: string;status: string;created_at: string}>; Relationships: [] };
      staffing_applicants: { Row: {id: string;organization_id: string;name: string;work_email: string;role: string;status: string;created_at: string}; Insert: {id?: string;organization_id: string;name: string;work_email?: string;role?: string;status?: string;created_at?: string}; Update: Partial<{id: string;organization_id: string;name: string;work_email: string;role: string;status: string;created_at: string}>; Relationships: [] };
      staffing_clients: { Row: {id: string;organization_id: string;name: string;contact_email: string;status: string;created_at: string}; Insert: {id?: string;organization_id: string;name: string;contact_email?: string;status?: string;created_at?: string}; Update: Partial<{id: string;organization_id: string;name: string;contact_email: string;status: string;created_at: string}>; Relationships: [] };
      service_jobs: { Row: {id: string;organization_id: string;name: string;customer: string;due_on: string;status: string;created_at: string}; Insert: {id?: string;organization_id: string;name: string;customer?: string;due_on: string;status?: string;created_at?: string}; Update: Partial<{id: string;organization_id: string;name: string;customer: string;due_on: string;status: string;created_at: string}>; Relationships: [] };
      agent_chat_actions: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          message_id: string
          kind: string
          lead_id: string | null
          status: string
          result: string
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          message_id: string
          kind: string
          lead_id?: string | null
          status?: string
          result?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          message_id?: string
          kind?: string
          lead_id?: string | null
          status?: string
          result?: string
          created_at?: string
        }
        Relationships: []
      }
      agent_chat_memories: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          body: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          body: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          body?: string
          updated_at?: string
        }
        Relationships: []
      }
      agent_chat_messages: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          thread_id: string
          role: string
          body: string
          status: string
          provider: string
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          thread_id: string
          role: string
          body?: string
          status?: string
          provider?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          thread_id?: string
          role?: string
          body?: string
          status?: string
          provider?: string
          created_at?: string
        }
        Relationships: []
      }
      agent_chat_requests: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          thread_id: string | null
          assistant_id: string | null
          fingerprint: string
          lease_token: string
          provider: string
          model: string
          reserved_usd: number
          estimated_usd: number | null
          input_tokens: number | null
          output_tokens: number | null
          status: string
          created_at: string
        }
        Insert: {
          id: string
          organization_id: string
          user_id: string
          thread_id?: string | null
          assistant_id?: string | null
          fingerprint: string
          lease_token?: string
          provider: string
          model: string
          reserved_usd: number
          estimated_usd?: number | null
          input_tokens?: number | null
          output_tokens?: number | null
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          thread_id?: string | null
          assistant_id?: string | null
          fingerprint?: string
          lease_token?: string
          provider?: string
          model?: string
          reserved_usd?: number
          estimated_usd?: number | null
          input_tokens?: number | null
          output_tokens?: number | null
          status?: string
          created_at?: string
        }
        Relationships: []
      }
      agent_chat_settings: {
        Row: {
          organization_id: string
          user_id: string
          provider: string
          model: string
          daily_paid_usd: number
          use_activity: boolean
          updated_at: string
        }
        Insert: {
          organization_id: string
          user_id: string
          provider?: string
          model?: string
          daily_paid_usd?: number
          use_activity?: boolean
          updated_at?: string
        }
        Update: {
          organization_id?: string
          user_id?: string
          provider?: string
          model?: string
          daily_paid_usd?: number
          use_activity?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      agent_chat_threads: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          title: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          title: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          title?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_projects: { Row: {id: string; organization_id: string; name: string; client: string; updated_at: string}; Insert: {id: string; organization_id: string; name: string; client?: string; updated_at?: string}; Update: Partial<{id: string; organization_id: string; name: string; client?: string; updated_at?: string}>; Relationships: [] };
      company_shifts: { Row: {id: string; organization_id: string; employee_id: string; starts_at: string; ends_at: string; status: string; created_at: string}; Insert: {id?: string; organization_id: string; employee_id: string; starts_at: string; ends_at: string; status?: string; created_at?: string}; Update: Partial<{id?: string; organization_id: string; employee_id: string; starts_at: string; ends_at: string; status?: string; created_at?: string}>; Relationships: [] };
      company_employees: { Row: {id: string; organization_id: string; name: string; work_email: string; employee_code: string; department: string; status: string; created_at: string}; Insert: {id?: string; organization_id: string; name: string; work_email?: string; employee_code?: string; department?: string; status?: string; created_at?: string}; Update: Partial<{id?: string; organization_id: string; name: string; work_email?: string; employee_code?: string; department?: string; status?: string; created_at?: string}>; Relationships: [] };
      studio_preferences: { Row: {creative_reference_id: string | null;organization_id: string; workflow: string; payroll_provider: string; payroll_cadence: string; updated_at: string}; Insert: {creative_reference_id?: string | null;organization_id: string; workflow?: string; payroll_provider?: string; payroll_cadence?: string; updated_at?: string}; Update: Partial<{creative_reference_id: string | null;organization_id: string; workflow?: string; payroll_provider?: string; payroll_cadence?: string; updated_at?: string}>; Relationships: [] };
      workspace_experiences: {
        Row: {organization_id: string; kind: string; revision: number; updated_at: string};
        Insert: {organization_id: string; kind: string; revision?: number; updated_at?: string};
        Update: {kind?: string; revision?: number}; Relationships: [];
      };
      creator_profiles: {
        Row: {organization_id: string; document: Json; revision: number; updated_at: string};
        Insert: {organization_id: string; document: Json; revision: number; updated_at?: string};
        Update: {document?: Json; revision?: number}; Relationships: [];
      };
      creator_profile_history: {
        Row: {id: string; organization_id: string; document: Json; revision: number; actor_id: string; created_at: string};
        Insert: {id?: string; organization_id: string; document: Json; revision: number; actor_id: string; created_at?: string};
        Update: {document?: Json}; Relationships: [];
      };

      business_audits: {
        Row: { id: string; organization_id: string; lead_id: string; document: Json; revision: number; approved_at: string | null; approved_by: string | null; approved_revision: number | null; approved_snapshot: Json | null; created_by: string; created_at: string; updated_at: string };
        Insert: { id?: string; organization_id: string; lead_id: string; document: Json; revision?: number; approved_at?: string | null; approved_by?: string | null; approved_revision?: number | null; approved_snapshot?: Json | null; created_by: string; created_at?: string; updated_at?: string };
        Update: { document?: Json; revision?: number };
        Relationships: [{ foreignKeyName: "business_audits_organization_id_lead_id_fkey"; columns: ["organization_id", "lead_id"]; isOneToOne: true; referencedRelation: "leads"; referencedColumns: ["organization_id", "id"] }];
      };
      business_pain_points: {
        Row: { id: string; organization_id: string; lead_id: string; audit_id: string | null; industry: string; document: Json; revision: number; created_by: string; created_at: string; updated_at: string };
        Insert: { id?: string; organization_id: string; lead_id: string; audit_id?: string | null; industry: string; document: Json; revision?: number; created_by: string; created_at?: string; updated_at?: string };
        Update: { document?: Json; revision?: number };
        Relationships: [{ foreignKeyName: "business_pain_points_organization_id_lead_id_fkey"; columns: ["organization_id", "lead_id"]; isOneToOne: false; referencedRelation: "leads"; referencedColumns: ["organization_id", "id"] }];
      };
      business_insight_history: {
        Row: { id: string; organization_id: string; entity_type: string; entity_id: string; revision: number; action: string; document: Json; actor_id: string; created_at: string };
        Insert: { id?: string; organization_id: string; entity_type: string; entity_id: string; revision: number; action: string; document: Json; actor_id: string; created_at?: string };
        Update: { document?: Json };
        Relationships: [];
      };

      agent_jobs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          attempts: number
          charged_credits: number | null
          created_at: string
          created_by: string
          error: string | null
          id: string
          idempotency_key: string
          input: Json
          kind: string
          lead_id: string | null
          lease_token: string | null
          lease_until: string | null
          organization_id: string
          reserved_credits: number
          result: Json | null
          run_after: string
          snapshot: Json
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          charged_credits?: number | null
          created_at?: string
          created_by?: string
          error?: string | null
          id?: string
          idempotency_key: string
          input?: Json
          kind: string
          lead_id?: string | null
          lease_token?: string | null
          lease_until?: string | null
          organization_id: string
          reserved_credits?: number
          result?: Json | null
          run_after?: string
          snapshot?: Json
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          charged_credits?: number | null
          created_at?: string
          created_by?: string
          error?: string | null
          id?: string
          idempotency_key?: string
          input?: Json
          kind?: string
          lead_id?: string | null
          lease_token?: string | null
          lease_until?: string | null
          organization_id?: string
          reserved_credits?: number
          result?: Json | null
          run_after?: string
          snapshot?: Json
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_jobs_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      agent_settings: {
        Row: {
          daily_job_limit: number
          explee_daily_credit_limit: number
          id: string
          organization_id: string
          paused: boolean
          postal_address: string
          sender_email: string
          sender_name: string
          updated_at: string
        }
        Insert: {
          daily_job_limit?: number
          explee_daily_credit_limit?: number
          id?: string
          organization_id: string
          paused?: boolean
          postal_address?: string
          sender_email?: string
          sender_name?: string
          updated_at?: string
        }
        Update: {
          daily_job_limit?: number
          explee_daily_credit_limit?: number
          id?: string
          organization_id?: string
          paused?: boolean
          postal_address?: string
          sender_email?: string
          sender_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          changed_fields: string[]
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          organization_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          changed_fields?: string[]
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          organization_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_fields?: string[]
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          contact_page: string | null
          created_at: string
          created_by: string
          dedupe_key: string | null
          email: string | null
          id: string
          industry: string
          location: string
          name: string
          organization_id: string
          phone: string | null
          social_urls: Json
          source_notes: string | null
          source_observed_at: string
          source_type: string
          source_url: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          contact_page?: string | null
          created_at?: string
          created_by?: string
          dedupe_key?: string | null
          email?: string | null
          id?: string
          industry: string
          location: string
          name: string
          organization_id: string
          phone?: string | null
          social_urls?: Json
          source_notes?: string | null
          source_observed_at?: string
          source_type?: string
          source_url?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          contact_page?: string | null
          created_at?: string
          created_by?: string
          dedupe_key?: string | null
          email?: string | null
          id?: string
          industry?: string
          location?: string
          name?: string
          organization_id?: string
          phone?: string | null
          social_urls?: Json
          source_notes?: string | null
          source_observed_at?: string
          source_type?: string
          source_url?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_events: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          lead_id: string
          note: string
          occurred_at: string
          organization_id: string
          source: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          kind: string
          lead_id: string
          note: string
          occurred_at: string
          organization_id: string
          source?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          lead_id?: string
          note?: string
          occurred_at?: string
          organization_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_events_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      growth_review_points: {
        Row: {
          confidence: string
          id: string
          last_researched_date: string | null
          observation: string
          organization_id: string
          pillar: string
          recommendation: string
          review_id: string
          source_url: string | null
          verification_status: string
        }
        Insert: {
          confidence?: string
          id?: string
          last_researched_date?: string | null
          observation?: string
          organization_id: string
          pillar: string
          recommendation?: string
          review_id: string
          source_url?: string | null
          verification_status?: string
        }
        Update: {
          confidence?: string
          id?: string
          last_researched_date?: string | null
          observation?: string
          organization_id?: string
          pillar?: string
          recommendation?: string
          review_id?: string
          source_url?: string | null
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "growth_review_points_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "growth_review_points_organization_id_review_id_fkey"
            columns: ["organization_id", "review_id"]
            isOneToOne: false
            referencedRelation: "growth_reviews"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      growth_reviews: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          lead_id: string
          organization_id: string
          revision: number
          suggested_offer: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          lead_id: string
          organization_id: string
          revision?: number
          suggested_offer?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          organization_id?: string
          revision?: number
          suggested_offer?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "growth_reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "growth_reviews_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      import_batches: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          filename: string
          fingerprint: string
          id: string
          label: string
          mapping: Json
          organization_id: string
          status: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          filename: string
          fingerprint: string
          id?: string
          label: string
          mapping: Json
          organization_id: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          filename?: string
          fingerprint?: string
          id?: string
          label?: string
          mapping?: Json
          organization_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      import_rows: {
        Row: {
          batch_id: string
          duplicate_reason: string | null
          errors: Json
          id: string
          lead_id: string | null
          organization_id: string
          payload: Json | null
          raw_row: Json
          row_number: number
          status: string
        }
        Insert: {
          batch_id: string
          duplicate_reason?: string | null
          errors?: Json
          id?: string
          lead_id?: string | null
          organization_id: string
          payload?: Json | null
          raw_row: Json
          row_number: number
          status: string
        }
        Update: {
          batch_id?: string
          duplicate_reason?: string | null
          errors?: Json
          id?: string
          lead_id?: string | null
          organization_id?: string
          payload?: Json | null
          raw_row?: Json
          row_number?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_organization_id_batch_id_fkey"
            columns: ["organization_id", "batch_id"]
            isOneToOne: false
            referencedRelation: "import_batches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "import_rows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      lead_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          lead_id: string
          organization_id: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string
          id?: string
          lead_id: string
          organization_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          lead_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_notes_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      leads: {
        Row: {
          last_replied_at: string | null
          warm_status: string | null
          audit_hypothesis_not_verified: string | null
          business_id: string
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          estimated_value_cents: number | null
          id: string
          follow_up_date: string | null
          next_follow_up: string | null
          organization_id: string
          research_metadata: Json
          research_priority: string | null
          status: Database["public"]["Enums"]["pipeline_status"]
          updated_at: string
        }
        Insert: {
          last_replied_at?: string | null
          warm_status?: string | null
          audit_hypothesis_not_verified?: string | null
          business_id: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          estimated_value_cents?: number | null
          id?: string
          next_follow_up?: string | null
          organization_id: string
          research_metadata?: Json
          research_priority?: string | null
          status?: Database["public"]["Enums"]["pipeline_status"]
          updated_at?: string
        }
        Update: {
          last_replied_at?: string | null
          warm_status?: string | null
          audit_hypothesis_not_verified?: string | null
          business_id?: string
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          estimated_value_cents?: number | null
          id?: string
          next_follow_up?: string | null
          organization_id?: string
          research_metadata?: Json
          research_priority?: string | null
          status?: Database["public"]["Enums"]["pipeline_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_organization_id_business_id_fkey"
            columns: ["organization_id", "business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          organization_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      outreach_drafts: {
        Row: {
          email_subject: string
          call_script: string
          created_at: string
          email_draft: string
          id: string
          lead_id: string
          organization_id: string
          status: string
          updated_at: string
        }
        Insert: {
          call_script?: string
          created_at?: string
          email_draft?: string
          id?: string
          lead_id: string
          organization_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          call_script?: string
          created_at?: string
          email_draft?: string
          id?: string
          lead_id?: string
          organization_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_drafts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outreach_drafts_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      suppression_entries: {
        Row: {
          created_at: string
          created_by: string
          domain: string | null
          email: string | null
          id: string
          lead_id: string
          organization_id: string
          reason: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          domain?: string | null
          email?: string | null
          id?: string
          lead_id: string
          organization_id: string
          reason: string
        }
        Update: {
          created_at?: string
          created_by?: string
          domain?: string | null
          email?: string | null
          id?: string
          lead_id?: string
          organization_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppression_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppression_entries_organization_id_lead_id_fkey"
            columns: ["organization_id", "lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      model_task_control: {Args:{org:string;payload?:Json};Returns:Json}
      model_hub_control: { Args: { org: string; payload?: Json }; Returns: Json }
      worker_exchange: { Args: { credential: string; payload?: Json }; Returns: Json }
      connection_link_control: { Args: { org: string; payload?: Json }; Returns: Json }
      desktop_pair_status: { Args: { challenge: string }; Returns: Json }
      resolve_connection_link: { Args: { link_hash: string }; Returns: Json }
      reply_control: { Args: { org:string; p:Json }; Returns: Json }
      operator_sessions: { Args: { payload?: Json }; Returns: Json }
      directive_control: { Args: { org: string; payload?: Json }; Returns: Json };
      playbook_control: { Args: {org:string;payload?:Json}; Returns: Json };
      portal_setup: { Args: { org: string }; Returns: Json };
      portal_access: { Args: Record<PropertyKey, never>; Returns: boolean };
      company_admission: {Args:{payload:Json};Returns:Json};
      agent_chat_control: { Args: { org: string; payload?: Json }; Returns: Json }
      configure_workspace_experience: {Args: {org: string;kind: string;expected_revision:number};Returns:Json};
      create_typed_workspace: {Args: {workspace_name: string;kind:string};Returns:string};
      save_creator_profile: {Args: {org:string;document:Json;expected_revision:number};Returns:Json};

      business_audit_command: { Args: { org: string; payload: Json }; Returns: Json };
      business_insight_summary: { Args: { org: string }; Returns: Json };

      assistant_schedule: { Args: { org: string }; Returns: Json }
      engine_state: { Args: { org: string; payload?: Json }; Returns: Json }
      engine_control: { Args: { org: string; payload: Json }; Returns: Json }
      pipeline_page: { Args: { org: string; payload?: Json }; Returns: Json }
      inventory_summary: { Args: { org: string }; Returns: Json }
      change_lead_trash: {
        Args: { org: string; lead: string; restore: boolean; expected_updated_at: string }
        Returns: string
      }
      list_lead_trash: { Args: { org: string; page?: number }; Returns: Json }

      google_connection: { Args: { org: string; payload?: Json }; Returns: Json };
      acquisition_state: { Args: { org: string; payload?: Json }; Returns: Json };
      save_acquisition_settings: { Args: { org: string; payload?: Json }; Returns: Json };
      enqueue_hourly_discovery: { Args: { org: string; payload?: Json }; Returns: Json };
      discovery_seen_sources: { Args: { org: string; payload?: Json }; Returns: Json };
      save_agreed_meeting: { Args: { org: string; payload?: Json }; Returns: Json };
      cancel_sales_meeting: { Args: { org: string; payload?: Json }; Returns: Json };
      approve_email_delivery: { Args: { org: string; payload?: Json }; Returns: Json };
      claim_email_delivery: { Args: { org: string; payload?: Json }; Returns: Json };
      finish_email_delivery: { Args: { org: string; payload?: Json }; Returns: Json };
      calendar_meeting: { Args: { org: string; payload?: Json }; Returns: Json };

      accept_agent_draft: {
        Args: { job: string; org: string }
        Returns: undefined
      }
      approve_growth_review: {
        Args: { expected_revision: number; lead: string; org: string }
        Returns: undefined
      }
      claim_agent_job: {
        Args: { org: string }
        Returns: Json
      }
      commit_prospect_import: {
        Args: { batch: string; org: string }
        Returns: string
      }
      preparation_capabilities: { Args: {org:string}; Returns: Json };
      resume_preparation: { Args: {org:string}; Returns: undefined };
      configure_agents: {
        Args: { config: Json; org: string }
        Returns: undefined
      }
      create_organization: {
        Args: { organization_name: string }
        Returns: string
      }
      create_prospect: { Args: { payload: Json }; Returns: string }
      crm_summary: { Args: { org: string }; Returns: Json }
      enqueue_agent_job: {
        Args: {
          job_kind: string
          lead?: string
          org: string
          parameters?: Json
          request_key?: string
        }
        Returns: string
      }
      finish_agent_job: {
        Args: {
          failure?: string
          job: string
          lease: string
          org: string
          output?: Json
        }
        Returns: undefined
      }
      log_contact_event: {
        Args: {
          event_at: string
          event_kind: string
          event_note: string
          lead: string
          org: string
        }
        Returns: string
      }
      preview_prospect_import: {
        Args: {
          batch_label: string
          field_mapping: Json
          file_fingerprint: string
          file_name: string
          org: string
          rows: Json
        }
        Returns: string
      }
      prospect_import_summary: {
        Args: { batch?: string; org: string }
        Returns: Json
      }
      save_growth_review: {
        Args: {
          expected_revision: number
          lead: string
          offer: string
          org: string
          points: Json
        }
        Returns: undefined
      }
      save_outreach_draft: {
        Args: {
          email_body: string
          follow_up?: string
          lead: string
          opening_script: string
          org: string
        }
        Returns: undefined
      }
      stop_agent_jobs: {
        Args: { job?: string; org: string }
        Returns: undefined
      }
    }
    Enums: {
      pipeline_status:
        | "Discovered"
        | "Researching"
        | "Qualified"
        | "Ready for Outreach"
        | "Contacted"
        | "Outreach Sent"
        | "Replied"
        | "Meeting Scheduled"
        | "Audit Delivered"
        | "Proposal Sent"
        | "Won"
        | "Lost"
        | "Suppressed"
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
      pipeline_status: [
        "Discovered",
        "Researching",
        "Qualified",
        "Ready for Outreach",
        "Contacted",
        "Outreach Sent",
        "Replied",
        "Meeting Scheduled",
        "Audit Delivered",
        "Proposal Sent",
        "Won",
        "Lost",
        "Suppressed",
      ],
    },
  },
} as const
