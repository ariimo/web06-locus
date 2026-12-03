#!/bin/sh
# DB를 처음 만들 때 한 번 실행된다. (postgis 이미지의 10_postgis.sh 다음)
# - 스키마의 location 컬럼 타입이 cdb_admin.geometry이므로, 예전 NCP Cloud DB처럼
#   PostGIS를 cdb_admin 스키마에 설치한다.
# - SQL의 ST_* 함수를 스키마 없이 부를 수 있도록 search_path에 cdb_admin을 넣는다.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-SQL
	DROP EXTENSION IF EXISTS postgis_tiger_geocoder CASCADE;
	DROP EXTENSION IF EXISTS postgis_topology CASCADE;
	DROP EXTENSION IF EXISTS postgis CASCADE;
	CREATE SCHEMA IF NOT EXISTS cdb_admin;
	CREATE EXTENSION postgis SCHEMA cdb_admin;
	CREATE SCHEMA IF NOT EXISTS locus;
	ALTER DATABASE "$POSTGRES_DB" SET search_path = "\$user", public, cdb_admin;
SQL
