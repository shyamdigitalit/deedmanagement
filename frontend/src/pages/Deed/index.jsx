import "../../styles/ListPage.css";

import React from "react";
import { Box, Button, Card, CardContent, Typography, Grid, TextField, MenuItem, LinearProgress, FormControl, InputLabel, Select, InputAdornment, IconButton, } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { DataGrid } from "@mui/x-data-grid";
import axiosInstance from "../../config/axiosInstance";
import { Close, Description, FileDownloadOutlined, HourglassTop, Map, Verified } from "@mui/icons-material";
import MUIDialog from "../../components/MUIDialog";
import AddEditDeed from "./AddEditDeed";
import { DEED_COLUMNS } from "./deed-columns";
import { useSearchParams } from "react-router";
import * as XLSX from "xlsx";
import moment from "moment";

const defaultFilters =  {
  plantId: "",
  nameOfMouza: "",
  deedNo: "",
  plotNo: "",
  mutatedKhatianNo: "",
  nameOfSeller: "",
  nameOfPurchaser: "",
  purchaseInCompany: "",
  fromDate: "",
  toDate: "",
}

export default function Deed() {
  const [searchParams] = useSearchParams();
  const queryPlantId = searchParams.get('plantId') || "";
  const [deedData, setDeedData] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [selectedDeed, setSelectedDeed] = React.useState(null);
  const [plantList, setPlantList] = React.useState([])
  const [filters, setFilters] = React.useState({...defaultFilters, plantId: queryPlantId});
  const [paginationModel, setPaginationModel] = React.useState({ page: 0, pageSize: 10 });
  const [totalCount, setTotalCount] = React.useState(0);
  const [areaTotals, setAreaTotals] = React.useState({ totalPurchasedArea: 0, totalMutatedArea: 0 });

  const handleClickOpen = () => {
    setOpen(true);
  };
  const handleClose = () => {
    setOpen(false);
    fetchDeeds();
  };

  React.useEffect(() => {
    getPlantList();
    document.title = "Deedwise";
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => fetchDeeds(filters), 500);
    return () => clearTimeout(timer);
  }, [filters, paginationModel]);

  const fetchDeeds = async (customFilters = filters) => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      queryParams.append("page", paginationModel.page + 1);
      queryParams.append("limit", paginationModel.pageSize);

      Object.entries(customFilters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const res = await axiosInstance.get( `/deed/fetch?${queryParams.toString()}` );
      setDeedData(res.data.data || []);
      setTotalCount(res.data.totalCount || 0);
      setAreaTotals({
        totalPurchasedArea: res.data.totalPurchasedArea || 0,
        totalMutatedArea: res.data.totalMutatedArea || 0,
      });

    } catch (err) {
      console.error(err);

    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setExporting(true);
      const queryParams = new URLSearchParams({ export: "true" });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) queryParams.append(key, value);
      });

      const res = await axiosInstance.get(`/deed/fetch?${queryParams.toString()}`);
      const rows = (res.data.data || []).map((deed) => ({
        "Plant": deed.plantName,
        "Location": deed.locationName,
        "Mouza": deed.nameOfMouza,
        "Deed No": deed.deedNo,
        "Plot No": deed.plotNumber,
        "Total Area": deed.totalArea,
        "Purchased Area": deed.totalPurchasedArea,
        "Balance Area": deed.remainingArea,
        "Mutated Khatian No": deed.mutatedKhatianNo,
        "Mutated Area": deed.totalMutatedArea,
        "Mutated": parseFloat(deed.totalMutatedArea) ? "YES" : "NO",
        "Seller": deed.nameOfSeller,
        "Purchaser": deed.nameOfPurchaser,
        "Purchase In Company": deed.purchaseInCompany,
        "File No": deed.remarks,
        "Created At": deed.createdAtITC,
        "Updated At": deed.updatedAtITC,
      }));

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Deeds");
      XLSX.writeFile(workbook, `Deed_Records_${moment().format("YYYYMMDD_HHmm")}.xlsx`);
    } catch (err) {
      console.error("Error exporting deeds:", err);
    } finally {
      setExporting(false);
    }
  };

  const getPlantList = async () => {
    try {
      const result = await axiosInstance.get(`/admin/plnt/fetch`).then(res => res.data)
      if(result.statuscode == 200) {
        setPlantList(result.data)
      }
    }
    catch (error) {
      console.error(error)
    }
  }


  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  };

  const handleClearFilters = () => {
    setFilters(defaultFilters);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  };


  const onEdit = (row) => {
    // console.log(row)
    setSelectedDeed(row)
    handleClickOpen();
  }
  
  const onDelete = async (row) => {
    const confirm = window.confirm(`Are you sure you want to delete deed ${row.deedNo}? This action cannot be undone.`);
    if (!confirm) return;
    console.log(row)
    try {
      const result = await axiosInstance.delete(`/deed/delete?id=${row._id}`).then(res => res.data)
      console.log(result)
      if(result.statuscode == 200) {
        fetchDeeds(filters)
      }
    }
    catch (error) {
      console.error(error)
    }
    
  }

  
  const downloadAllFiles = async (row) => {
    try {
        const response = await axiosInstance.get(
            `/file/downloadall?deedId=${row._id}`,
            {
                responseType: "blob",
            }
        );

        const url = window.URL.createObjectURL(
            new Blob([response.data], {
                type: "application/zip",
            })
        );

        const link = document.createElement("a");

        link.href = url;
        link.download = `Deed_${row.deedNo}_Docs.zip`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

    } catch (error) {
        console.error("Error downloading documents:", error);
    }
  };


  return (
    <Box className="module-container" p={3}>

      <MUIDialog open={open} handleClose={handleClose} 
        icon={<Description sx={{ color: '#fff', fontSize: 22 }} />} 
        title={selectedDeed ? "Update Detail" : "Add New Detail"} 
        description={"Enter legal and land aquisition details"}
        content={<AddEditDeed plantId={queryPlantId} selectedDeed={selectedDeed} handleClose={handleClose}  />}>
      </MUIDialog>

      {/* Header */}
      <Box display="flex" justifyContent="space-between" mb={3}>
        <Box>
          <Typography variant="h5" fontWeight={600}>
            Land Management
          </Typography>
          <Typography color="text.secondary">
            Track, verify, and manage land acquisition
          </Typography>
        </Box>

        <Button className="add-button" onClick={() => {
          setSelectedDeed(null)
          setOpen(true)
        }}>
          <AddIcon /> Add Deed </Button>
        {/* <Link to="form">

        </Link> */}
      </Box>

      {/* Deed List */}
      <Card className="datagrid-card" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} >
            <Typography variant="h6" fontWeight={600}>
              {/* Deed List */}
            </Typography>

            {/* Filters */}
            <Box display="flex" gap={2} flexWrap="wrap">

              {!!plantList.length && (
                <FormControl size="small" variant="outlined" fullWidth style={{ width: 180 }} >
                  <InputLabel id="plant-label">Plant</InputLabel>

                  <Select labelId="plant-label" label="Plant" id="plant" value={filters.plantId || ""}
                    onChange={(e) => handleFilterChange("plantId", e.target.value)}
                    endAdornment={
                      filters.plantId && (
                        <IconButton size="small" sx={{ mr: 2 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFilterChange("plantId", "");
                          }}
                        >
                          <Close fontSize="small" />
                        </IconButton>
                      )
                    }
                  >
                    <MenuItem value=""> <em>Select</em> </MenuItem>
                    {plantList.map((plant) => <MenuItem key={plant._id} value={plant._id}> {plant.plantName} </MenuItem>)}
                  </Select>
                </FormControl>
              )}

              <TextField size="small" label="Mouza Name" value={filters.nameOfMouza} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("nameOfMouza", e.target.value)}
                InputProps={{
                  endAdornment: filters.nameOfMouza && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("nameOfMouza", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Deed No" value={filters.deedNo} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("deedNo", e.target.value)}
                InputProps={{
                  endAdornment: filters.deedNo && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("deedNo", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Khatian No" value={filters.mutatedKhatianNo} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("mutatedKhatianNo", e.target.value)}
                InputProps={{
                  endAdornment: filters.mutatedKhatianNo && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("mutatedKhatianNo", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Plot No" value={filters.plotNo} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("plotNo", e.target.value)}
                InputProps={{
                  endAdornment: filters.plotNo && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("plotNo", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Seller" value={filters.nameOfSeller} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("nameOfSeller", e.target.value)}
                InputProps={{
                  endAdornment: filters.nameOfSeller && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("nameOfSeller", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Purchaser" value={filters.nameOfPurchaser} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("nameOfPurchaser", e.target.value)}
                InputProps={{
                  endAdornment: filters.nameOfPurchaser && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("nameOfPurchaser", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField size="small" label="Mutated in Company" value={filters.purchaseInCompany} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("purchaseInCompany", e.target.value)}
                InputProps={{
                  endAdornment: filters.purchaseInCompany && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("purchaseInCompany", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField type="date" size="small" label="From Date" value={filters.fromDate} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("fromDate", e.target.value)}
                InputLabelProps={{ shrink: true }}
                InputProps={{
                  endAdornment: filters.fromDate && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("fromDate", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField type="date" size="small" label="To Date" value={filters.toDate} style={{ width: 180 }}
                onChange={(e) => handleFilterChange("toDate", e.target.value)}
                InputLabelProps={{ shrink: true }}
                InputProps={{
                  endAdornment: filters.toDate && (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => handleFilterChange("toDate", "")} >
                        <Close fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Button onClick={handleClearFilters}> <Close /> Clear Filter </Button>
            </Box>
          </Box>

          {loading && <LinearProgress />}

          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
            <Box display="flex" gap={4}>
              <Typography fontWeight={600}>
                Total Purchased Area: {areaTotals.totalPurchasedArea.toLocaleString()}
              </Typography>
              <Typography fontWeight={600}>
                Total Mutated Area: {areaTotals.totalMutatedArea.toLocaleString()}
              </Typography>
            </Box>
            <Button variant="outlined" size="small" startIcon={<FileDownloadOutlined />} onClick={exportToExcel} disabled={exporting}>
              {exporting ? "Exporting..." : "Export All"}
            </Button>
          </Box>

          <Box height={450}>
            <DataGrid rows={deedData} columns={DEED_COLUMNS({ onEdit, onDelete, downloadAllFiles })} getRowId={(row) => row._id}
              paginationMode="server" rowCount={totalCount} paginationModel={paginationModel} onPaginationModelChange={setPaginationModel}
              pageSizeOptions={[5, 10, 15, 25]} disableRowSelectionOnClick showToolbar
              sx={{
                border: "none",
                "& .MuiDataGrid-columnHeaders": {
                  backgroundColor: "#fafafa",
                  fontWeight: 600,
                },
              }}
            />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}