export interface User {
  id: number;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_public: boolean;
  imports_private: boolean;
}
