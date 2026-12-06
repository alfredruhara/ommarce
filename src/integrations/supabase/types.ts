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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      branch_stock_history: {
        Row: {
          actor_id: string | null
          created_at: string
          destination_branch: string | null
          id: string
          location: string
          product: string
          product_code: string
          product_id: string
          qty: number
          reference_id: string | null
          source_branch: string | null
          stock_after: number
          stock_before: number
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          destination_branch?: string | null
          id?: string
          location: string
          product: string
          product_code: string
          product_id: string
          qty: number
          reference_id?: string | null
          source_branch?: string | null
          stock_after: number
          stock_before: number
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          destination_branch?: string | null
          id?: string
          location?: string
          product?: string
          product_code?: string
          product_id?: string
          qty?: number
          reference_id?: string | null
          source_branch?: string | null
          stock_after?: number
          stock_before?: number
          type?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          active: boolean
          created_at: string
          id: string
          image_urls: Json
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id: string
          image_urls?: Json
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          image_urls?: Json
          name?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          email: string
          id: string
          location: string
          name: string
          phone: string
        }
        Insert: {
          created_at?: string
          email?: string
          id: string
          location?: string
          name: string
          phone?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          location?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      members: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
          location: string
          name: string
          role: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id: string
          location: string
          name: string
          role: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
          location?: string
          name?: string
          role?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          customer: string
          id: string
          method: string
          sale_id: string | null
          transfer_id: string | null
          voided_at: string | null
          voided_by: string | null
          voided_reason: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          customer: string
          id: string
          method: string
          sale_id?: string | null
          transfer_id?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          customer?: string
          id?: string
          method?: string
          sale_id?: string | null
          transfer_id?: string | null
          voided_at?: string | null
          voided_by?: string | null
          voided_reason?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          buy: number
          category: string
          code: string
          created_at: string
          discount: number
          id: string
          image_urls: Json
          location: string
          name: string
          price: number
          stock: number
          threshold: number
        }
        Insert: {
          active?: boolean
          buy?: number
          category?: string
          code: string
          created_at?: string
          discount?: number
          id: string
          image_urls?: Json
          location: string
          name: string
          price?: number
          stock?: number
          threshold?: number
        }
        Update: {
          active?: boolean
          buy?: number
          category?: string
          code?: string
          created_at?: string
          discount?: number
          id?: string
          image_urls?: Json
          location?: string
          name?: string
          price?: number
          stock?: number
          threshold?: number
        }
        Relationships: []
      }
      sales: {
        Row: {
          cancelled_at: string | null
          cancellation_reason: string | null
          created_at: string
          customer: string
          delivery_address: string | null
          fulfillment: string
          id: string
          items: Json
          location: string
          notes: string | null
          paid: number
          payment_date: string | null
          payment_reference: string | null
          payment_status: string
          status: string
          staff: string
          total: number
        }
        Insert: {
          cancelled_at?: string | null
          cancellation_reason?: string | null
          created_at?: string
          customer: string
          delivery_address?: string | null
          fulfillment?: string
          id: string
          items?: Json
          location: string
          notes?: string | null
          paid?: number
          payment_date?: string | null
          payment_reference?: string | null
          payment_status?: string
          status?: string
          staff?: string
          total?: number
        }
        Update: {
          cancelled_at?: string | null
          cancellation_reason?: string | null
          created_at?: string
          customer?: string
          delivery_address?: string | null
          fulfillment?: string
          id?: string
          items?: Json
          location?: string
          notes?: string | null
          paid?: number
          payment_date?: string | null
          payment_reference?: string | null
          payment_status?: string
          status?: string
          staff?: string
          total?: number
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          location: string
          product: string
          qty: number
          type: string
        }
        Insert: {
          created_at?: string
          id: string
          location: string
          product: string
          qty: number
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          location?: string
          product?: string
          qty?: number
          type?: string
        }
        Relationships: []
      }
      transfers: {
        Row: {
          created_at: string
          estimated_value: number | null
          expected_clearance_date: string | null
          from: string
          id: string
          paid: number | null
          payment_method: string | null
          product: string
          product_id: string | null
          qty: number
          status: string
          stock_reserved: boolean
          to: string
          transfer_value: number | null
        }
        Insert: {
          created_at?: string
          estimated_value?: number | null
          expected_clearance_date?: string | null
          from: string
          id: string
          paid?: number | null
          payment_method?: string | null
          product: string
          product_id?: string | null
          qty: number
          status?: string
          stock_reserved?: boolean
          to: string
          transfer_value?: number | null
        }
        Update: {
          created_at?: string
          estimated_value?: number | null
          expected_clearance_date?: string | null
          from?: string
          id?: string
          paid?: number | null
          payment_method?: string | null
          product?: string
          product_id?: string | null
          qty?: number
          status?: string
          stock_reserved?: boolean
          to?: string
          transfer_value?: number | null
        }
        Relationships: []
      }
      user_branch_assignments: {
        Row: {
          branch_id: string
          can_receive: boolean
          can_send: boolean
          created_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          branch_id: string
          can_receive?: boolean
          can_send?: boolean
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          branch_id?: string
          can_receive?: boolean
          can_send?: boolean
          created_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_branch_assignments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          active: boolean
          created_at: string
          role: Database["public"]["Enums"]["ommarce_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          role: Database["public"]["Enums"]["ommarce_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          role?: Database["public"]["Enums"]["ommarce_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ommarce_adjust_stock: {
        Args: { delta: number; event_type: string; product_id: string }
        Returns: undefined
      }
      ommarce_create_sale: {
        Args: {
          p_amount_paid?: number | null
          p_customer: string
          p_delivery_address?: string | null
          p_location?: string | null
          p_notes?: string | null
          p_payment_date?: string | null
          p_payment_method?: string | null
          p_payment_reference?: string | null
          p_sale_items: Json
          p_staff?: string | null
        }
        Returns: string
      }
      ommarce_create_transfer: {
        Args: {
          destination: string
          estimated_value?: number | null
          expected_clearance_date?: string | null
          paid?: number
          payment_method?: string | null
          product_id: string
          quantity: number
          source_branch: string
          transfer_value?: number | null
        }
        Returns: string
      }
      ommarce_location_allowed: { Args: { loc: string }; Returns: boolean }
      ommarce_access_users: {
        Args: never
        Returns: {
          id: string
          email: string
          name: string
          role: Database["public"]["Enums"]["ommarce_role"] | null
          active: boolean
          assignments: Json
        }[]
      }
      ommarce_cancel_sale: {
        Args: { reason?: string | null; sale_id: string }
        Returns: undefined
      }
      ommarce_record_payment: {
        Args: {
          account_customer?: string | null
          amount: number
          method: string
          sale_id?: string | null
          transfer_id?: string | null
        }
        Returns: undefined
      }
      ommarce_role: {
        Args: never
        Returns: Database["public"]["Enums"]["ommarce_role"]
      }
      ommarce_set_access: {
        Args: {
          assignments: Json
          is_active: boolean
          new_role: Database["public"]["Enums"]["ommarce_role"]
          target: string
        }
        Returns: undefined
      }
      ommarce_transfer_allowed: {
        Args: { direction: string; loc: string }
        Returns: boolean
      }
      ommarce_transfer_status: {
        Args: { new_status: string; transfer_id: string }
        Returns: undefined
      }
      ommarce_workspace: { Args: never; Returns: Json }
    }
    Enums: {
      ommarce_role: "Super Admin" | "Admin" | "Manager"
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
      ommarce_role: ["Super Admin", "Admin", "Manager"],
    },
  },
} as const
