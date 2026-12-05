ALTER TABLE public.customer_launch_waitlist
  DROP CONSTRAINT customer_launch_waitlist_country_check,
  ADD CONSTRAINT customer_launch_waitlist_country_check CHECK (country = ANY (ARRAY[
    'AF','AX','AL','DZ','AS','AD','AO','AI','AQ','AG','AR','AM','AW','AC','AU','AT','AZ',
    'BS','BH','BD','BB','BY','BE','BZ','BJ','DY','BM','BT','BO','BA','BW','BV','BR','IO','VG','BN','BG','BF','HV','BI',
    'KH','CM','CA','IC','CV','BQ','KY','CF','EA','TD','CL','CN','CX','CP','CC','CO','KM','CG','CD','ZR','CK','CR','CI','HR','AN','CW','CY','CZ',
    'DK','DG','DJ','DM','DO','EC','EG','SV','GQ','ER','EE','SZ','ET','FK','FO','FJ','FI','FR','FX','GF','PF','TF',
    'GA','GM','GE','DD','DE','GH','GI','GR','GL','GD','GP','GU','GT','GG','GN','GW','GY','HT','HM','HN','HK','HU',
    'IS','IN','ID','IQ','IE','IM','IL','IT','JM','JP','JE','JO','KZ','KE','KI','KW','KG','LA','LV','LB','LS','LR','LY','LI','LT','LU',
    'MO','MG','MW','MY','MV','ML','MT','MH','MQ','MR','MU','YT','MX','FM','MD','MC','MN','ME','MS','MA','MZ','BU','MM',
    'NA','NR','NP','NL','NC','NZ','NI','NE','NG','NU','NF','MK','MP','NO','OM','PK','PW','PS','PA','PG','PY','PE','PH','PN','PL','PT','PR',
    'QA','RE','RO','RU','SU','RW','WS','SM','ST','CQ','SA','SN','CS','RS','YU','SC','SL','SG','SX','SK','SI','SB','SO','ZA','GS','KR','SS','ES','LK',
    'BL','SH','KN','LC','MF','PM','VC','SD','SR','SJ','SE','CH','TW','TJ','TZ','TH','TL','TP','TG','TK','TO','TT','TA','TN','TR','TM','TC','TV',
    'UM','VI','UG','UA','AE','GB','UK','US','UY','UZ','NH','VU','VA','VE','VD','VN','WF','EH','YD','YE','ZM','RH','ZW'
  ]::text[]));