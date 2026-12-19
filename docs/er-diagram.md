# SmartBite Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    OUTLETS ||--o{ MENU_ITEMS : serves
    OUTLETS ||--o{ ORDERS : fulfills
    OUTLETS ||--o{ SLOT_CAPACITY : configures
    ORDERS ||--|{ ORDER_ITEMS : contains
    MENU_ITEMS ||--o{ ORDER_ITEMS : referenced_by

    USERS {
        text id PK
        text role "student | staff | admin"
        text name
        text roll_no UK
        text email UK
        text password_hash
        text department
        text year
        text outlet_id FK
        text prefs_json
    }

    OUTLETS {
        text id PK
        text code UK "ZC | CT | CCD | SF"
        text slug UK
        text name
        text tagline
        text open_time
        text close_time
        int active_staff
        int rush_mode
        int slot_capacity
    }

    MENU_ITEMS {
        text id PK
        text outlet_id FK
        text name
        text category
        int price "INR"
        int is_veg
        text spice_level
        real prep_weight
        int available
        text options_json
        text packshot_key
    }

    ORDERS {
        text id PK
        text user_id FK
        text outlet_id FK
        text token "e.g. ZC-047"
        text status "received | preparing | ready | collected | cancelled"
        text payment_method
        int total_amount
        text pickup_at
        int is_scheduled
        text placed_at
        text ready_at
        real predicted_wait_min
        real actual_wait_min
        int queue_length_at_order
        real prep_weight_ahead
        real order_prep_weight
        int active_staff_at_order
        int rush_mode_at_order
        int rating
    }

    ORDER_ITEMS {
        text id PK
        text order_id FK
        text menu_item_id FK
        text name
        int quantity
        int unit_price
        text customisation_json
    }

    AI_METRICS {
        text id PK
        text model_name
        text metrics_json
        text feature_importances_json
        int sample_count
        text trained_at
    }
```
