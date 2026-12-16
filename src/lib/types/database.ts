// The database schema as TypeScript, in the shape supabase-js expects (the same shape
// `supabase gen types typescript` produces): every table has Row, Insert, Update and
// Relationships, and the schema has Views, Functions, Enums and CompositeTypes. supabase-js
// 2.120 checks that shape strictly and types every query as `never` if it is missing.
// Relationships list only foreign keys between public tables; user ids reference auth.users.
export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          status: 'online' | 'offline' | 'in_game' | 'away';
          current_game_id: string | null;
          last_seen: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          avatar_url?: string | null;
          status?: 'online' | 'offline' | 'in_game' | 'away';
          current_game_id?: string | null;
          last_seen?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          status?: 'online' | 'offline' | 'in_game' | 'away';
          current_game_id?: string | null;
          last_seen?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_profiles_current_game_id_fkey';
            columns: ['current_game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      friends: {
        Row: {
          id: string;
          user_id: string;
          friend_id: string;
          status: 'pending' | 'accepted' | 'blocked';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          friend_id: string;
          status?: 'pending' | 'accepted' | 'blocked';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          friend_id?: string;
          status?: 'pending' | 'accepted' | 'blocked';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: 'friend_request' | 'game_invite' | 'game_update' | 'friend_joined_game';
          title: string;
          message: string;
          data: Record<string, unknown> | null;
          is_read: boolean;
          requires_action: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: 'friend_request' | 'game_invite' | 'game_update' | 'friend_joined_game';
          title: string;
          message: string;
          data?: Record<string, unknown> | null;
          is_read?: boolean;
          requires_action?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: 'friend_request' | 'game_invite' | 'game_update' | 'friend_joined_game';
          title?: string;
          message?: string;
          data?: Record<string, unknown> | null;
          is_read?: boolean;
          requires_action?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      game_invitations: {
        Row: {
          id: string;
          game_id: string;
          inviter_id: string;
          invitee_id: string;
          status: 'pending' | 'accepted' | 'declined' | 'expired';
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          game_id: string;
          inviter_id: string;
          invitee_id: string;
          status?: 'pending' | 'accepted' | 'declined' | 'expired';
          expires_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          game_id?: string;
          inviter_id?: string;
          invitee_id?: string;
          status?: 'pending' | 'accepted' | 'declined' | 'expired';
          expires_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'game_invitations_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
      games: {
        Row: {
          id: string;
          created_at: string;
          game_type: 'kings-cup' | 'never-have-i-ever' | 'custom-deck';
          players: string[];
          current_drinks: number;
          current_player_index: number;
          is_active: boolean;
          created_by: string;
        };
        Insert: {
          id?: string;
          created_at?: string;
          game_type: 'kings-cup' | 'never-have-i-ever' | 'custom-deck';
          players: string[];
          current_drinks?: number;
          current_player_index?: number;
          is_active?: boolean;
          created_by: string;
        };
        Update: {
          id?: string;
          created_at?: string;
          game_type?: 'kings-cup' | 'never-have-i-ever' | 'custom-deck';
          players?: string[];
          current_drinks?: number;
          current_player_index?: number;
          is_active?: boolean;
          created_by?: string;
        };
        Relationships: [];
      };
      game_history: {
        Row: {
          id: string;
          created_at: string;
          game_id: string;
          action: string;
          player: string;
          details: Record<string, unknown>;
        };
        Insert: {
          id?: string;
          created_at?: string;
          game_id: string;
          action: string;
          player: string;
          details?: Record<string, unknown>;
        };
        Update: {
          id?: string;
          created_at?: string;
          game_id?: string;
          action?: string;
          player?: string;
          details?: Record<string, unknown>;
        };
        Relationships: [
          {
            foreignKeyName: 'game_history_game_id_fkey';
            columns: ['game_id'];
            isOneToOne: false;
            referencedRelation: 'games';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type UserProfile = Database['public']['Tables']['user_profiles']['Row'];
export type Friend = Database['public']['Tables']['friends']['Row'];
export type Notification = Database['public']['Tables']['notifications']['Row'];
export type GameInvitation = Database['public']['Tables']['game_invitations']['Row'];
export type Game = Database['public']['Tables']['games']['Row'];
export type GameHistory = Database['public']['Tables']['game_history']['Row'];
