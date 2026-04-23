export type Json =
	| string
	| number
	| boolean
	| null
	| { [key: string]: Json | undefined }
	| Json[];

export type IntentLabel =
	| 'advice_request'
	| 'pricing_feedback'
	| 'landing_page_feedback'
	| 'growth_discussion'
	| 'build_in_public'
	| 'tool_request'
	| 'low_fit';

export type RiskLabel = 'low' | 'medium' | 'high';
export type ThreadStatus =
	| 'discovered'
	| 'qualified'
	| 'drafted'
	| 'approved'
	| 'posted'
	| 'ignored'
	| 'archived';
export type DraftType = 'comment_reply' | 'text_post' | 'founder_post' | 'teardown_post';
export type DraftStatus = 'generated' | 'editing' | 'approved' | 'rejected' | 'posted';
export type PostKind = 'comment' | 'text_post' | 'manual_log';
export type ExecutionMode = 'manual' | 'api' | 'dry_run';
export type PostStatus = 'logged' | 'queued' | 'posted' | 'failed';
export type JobType =
	| 'discover_threads'
	| 'refresh_thread_scores'
	| 'generate_drafts'
	| 'sync_post_metrics'
	| 'thread_comment_sync'
	| 'audit_to_content';
export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
export type PromptCategory =
	| 'opportunity_reply'
	| 'founder_reply'
	| 'soft_mention'
	| 'audit_to_content'
	| 'critique'
	| 'rewrite';
export type PlaybookCategory =
	| 'winning_hook'
	| 'banned_phrase'
	| 'cta_style'
	| 'subreddit_note'
	| 'good_example'
	| 'bad_example'
	| 'prompt_note'
	| 'insight';

export interface Database {
	public: {
		Tables: {
			subreddits: {
				Row: {
					id: string;
					name: string;
					active: boolean;
					priority: number;
					allow_links: boolean;
					allow_product_mentions: boolean;
					text_post_only: boolean;
					cadence_days: number;
					rules_summary: string | null;
					notes: string | null;
					last_synced_at: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					active?: boolean;
					priority?: number;
					allow_links?: boolean;
					allow_product_mentions?: boolean;
					text_post_only?: boolean;
					cadence_days?: number;
					rules_summary?: string | null;
					notes?: string | null;
					last_synced_at?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: Partial<Database['public']['Tables']['subreddits']['Insert']>;
				Relationships: [];
			};
			keywords: {
				Row: {
					id: string;
					phrase: string;
					active: boolean;
					weight: number;
					intent_category: IntentLabel;
					created_at: string;
				};
				Insert: {
					id?: string;
					phrase: string;
					active?: boolean;
					weight?: number;
					intent_category: IntentLabel;
					created_at?: string;
				};
				Update: Partial<Database['public']['Tables']['keywords']['Insert']>;
				Relationships: [];
			};
			threads: {
				Row: {
					id: string;
					reddit_fullname: string;
					reddit_post_id: string;
					subreddit_name: string;
					title: string;
					body: string | null;
					author_name: string | null;
					permalink: string;
					external_url: string | null;
					thread_created_at: string;
					fetched_at: string;
					upvote_score: number;
					comment_count: number;
					matched_keywords: Json;
					intent_label: IntentLabel;
					opportunity_score: number;
					risk_score: number;
					risk_label: RiskLabel;
					fit_score: number;
					freshness_score: number;
					engagement_score: number;
					rule_penalty: number;
					status: ThreadStatus;
					ignored_reason: string | null;
					thread_snapshot: Json;
					score_explanation: Json;
				};
				Insert: {
					id?: string;
					reddit_fullname: string;
					reddit_post_id: string;
					subreddit_name: string;
					title: string;
					body?: string | null;
					author_name?: string | null;
					permalink: string;
					external_url?: string | null;
					thread_created_at: string;
					fetched_at?: string;
					upvote_score?: number;
					comment_count?: number;
					matched_keywords?: Json;
					intent_label?: IntentLabel;
					opportunity_score?: number;
					risk_score?: number;
					risk_label?: RiskLabel;
					fit_score?: number;
					freshness_score?: number;
					engagement_score?: number;
					rule_penalty?: number;
					status?: ThreadStatus;
					ignored_reason?: string | null;
					thread_snapshot?: Json;
					score_explanation?: Json;
				};
				Update: Partial<Database['public']['Tables']['threads']['Insert']>;
				Relationships: [];
			};
			thread_comments: {
				Row: {
					id: string;
					thread_id: string;
					reddit_comment_id: string;
					author_name: string | null;
					body: string;
					score: number;
					created_at_remote: string;
					snapshot: Json;
					created_at: string;
				};
				Insert: {
					id?: string;
					thread_id: string;
					reddit_comment_id: string;
					author_name?: string | null;
					body: string;
					score?: number;
					created_at_remote: string;
					snapshot?: Json;
					created_at?: string;
				};
				Update: Partial<Database['public']['Tables']['thread_comments']['Insert']>;
				Relationships: [];
			};
			drafts: {
				Row: {
					id: string;
					thread_id: string | null;
					draft_type: DraftType;
					variant_index: number;
					status: DraftStatus;
					title: string | null;
					body: string;
					mention_product: boolean;
					include_link: boolean;
					cta_type: string | null;
					quality_score: number;
					confidence_score: number;
					safety_score: number;
					hook_score: number;
					specificity_score: number;
					salesiness_score: number;
					reasoning_summary: string | null;
					generation_payload: Json;
					edited_by_user: boolean;
					approved_at: string | null;
					rejected_at: string | null;
					posted_at: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					thread_id?: string | null;
					draft_type: DraftType;
					variant_index: number;
					status?: DraftStatus;
					title?: string | null;
					body: string;
					mention_product?: boolean;
					include_link?: boolean;
					cta_type?: string | null;
					quality_score?: number;
					confidence_score?: number;
					safety_score?: number;
					hook_score?: number;
					specificity_score?: number;
					salesiness_score?: number;
					reasoning_summary?: string | null;
					generation_payload?: Json;
					edited_by_user?: boolean;
					approved_at?: string | null;
					rejected_at?: string | null;
					posted_at?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: Partial<Database['public']['Tables']['drafts']['Insert']>;
				Relationships: [];
			};
			posts: {
				Row: {
					id: string;
					draft_id: string | null;
					thread_id: string | null;
					subreddit_name: string;
					reddit_thing_id: string | null;
					reddit_url: string | null;
					post_kind: PostKind;
					execution_mode: ExecutionMode;
					status: PostStatus;
					posted_title: string | null;
					posted_body: string;
					posted_at: string | null;
					response_snapshot: Json;
					created_at: string;
				};
				Insert: {
					id?: string;
					draft_id?: string | null;
					thread_id?: string | null;
					subreddit_name: string;
					reddit_thing_id?: string | null;
					reddit_url?: string | null;
					post_kind: PostKind;
					execution_mode: ExecutionMode;
					status?: PostStatus;
					posted_title?: string | null;
					posted_body: string;
					posted_at?: string | null;
					response_snapshot?: Json;
					created_at?: string;
				};
				Update: Partial<Database['public']['Tables']['posts']['Insert']>;
				Relationships: [];
			};
			metrics: {
				Row: {
					id: string;
					post_id: string;
					captured_at: string;
					upvotes: number;
					comments: number;
					clicks: number;
					signups: number;
					notes: string | null;
				};
				Insert: {
					id?: string;
					post_id: string;
					captured_at?: string;
					upvotes?: number;
					comments?: number;
					clicks?: number;
					signups?: number;
					notes?: string | null;
				};
				Update: Partial<Database['public']['Tables']['metrics']['Insert']>;
				Relationships: [];
			};
			settings: {
				Row: {
					key: string;
					value: Json;
					updated_at: string;
				};
				Insert: {
					key: string;
					value?: Json;
					updated_at?: string;
				};
				Update: Partial<Database['public']['Tables']['settings']['Insert']>;
				Relationships: [];
			};
			jobs: {
				Row: {
					id: string;
					job_type: JobType;
					status: JobStatus;
					payload: Json;
					result: Json;
					error_message: string | null;
					started_at: string | null;
					finished_at: string | null;
					created_at: string;
					updated_at: string;
					available_at: string;
					attempt_count: number;
					worker_name: string | null;
				};
				Insert: {
					id?: string;
					job_type: JobType;
					status?: JobStatus;
					payload?: Json;
					result?: Json;
					error_message?: string | null;
					started_at?: string | null;
					finished_at?: string | null;
					created_at?: string;
					updated_at?: string;
					available_at?: string;
					attempt_count?: number;
					worker_name?: string | null;
				};
				Update: Partial<Database['public']['Tables']['jobs']['Insert']>;
				Relationships: [];
			};
			prompt_templates: {
				Row: {
					id: string;
					name: string;
					category: PromptCategory;
					system_prompt: string;
					user_prompt: string;
					active: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					category: PromptCategory;
					system_prompt: string;
					user_prompt: string;
					active?: boolean;
					created_at?: string;
					updated_at?: string;
				};
				Update: Partial<Database['public']['Tables']['prompt_templates']['Insert']>;
				Relationships: [];
			};
			playbook_notes: {
				Row: {
					id: string;
					category: PlaybookCategory;
					title: string;
					body: string;
					subreddit_name: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					category: PlaybookCategory;
					title: string;
					body: string;
					subreddit_name?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: Partial<Database['public']['Tables']['playbook_notes']['Insert']>;
				Relationships: [];
			};
		};
		Views: Record<string, never>;
		Functions: {
			claim_next_job: {
				Args: {
					worker_name?: string;
				};
				Returns: Database['public']['Tables']['jobs']['Row'][];
			};
		};
		Enums: Record<string, never>;
		CompositeTypes: Record<string, never>;
	};
}
